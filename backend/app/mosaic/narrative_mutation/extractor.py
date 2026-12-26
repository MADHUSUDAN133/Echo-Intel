"""MOSAIC Module B: Structured Narrative Claim Extraction & Field-Level Mutation Detection."""

from __future__ import annotations

import hashlib
import math
import re
from typing import Any, Dict, List, Optional

from app.core.hardware import hardware_manager

CLAIM_FIELDS = [
    "subject",
    "action",
    "location",
    "claim_date",
    "claim_time",
    "quantity",
    "event_label",
    "source_attribution",
]


def _embed_text(text: str) -> List[float]:
    """Encode claim text using SentenceTransformers when available, else deterministic char-ngram hash vector."""
    def _loader(_device: str):
        from sentence_transformers import SentenceTransformer  # type: ignore
        from app.core.config import settings

        return SentenceTransformer(settings.embedding_model_name, device=_device, local_files_only=settings.offline_mode)

    model = hardware_manager.get_or_load_model("text_embedder", _loader)
    if model is not None:
        try:
            with hardware_manager.acquire_gpu():
                vec = model.encode(text, normalize_embeddings=True)
                return [round(float(x), 5) for x in vec.tolist()]
        except Exception:
            pass

    # Deterministic 64-dim hashed token + char-trigram vector (zero-dependency offline fallback)
    dims = 64
    vec = [0.0] * dims
    cleaned = re.sub(r"[^a-z0-9\s]", " ", text.lower())
    tokens = cleaned.split()
    for tok in tokens:
        idx = int(hashlib.md5(tok.encode("utf-8")).hexdigest(), 16) % dims
        vec[idx] += 1.0
    for i in range(max(0, len(cleaned) - 2)):
        tri = cleaned[i : i + 3]
        idx = int(hashlib.md5(tri.encode("utf-8")).hexdigest(), 16) % dims
        vec[idx] += 0.35
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 5) for v in vec]


def extract_structured_claim(raw_text: str, source_handle: Optional[str] = None) -> Dict[str, Any]:
    """Extract structured narrative fields from post caption or transcript."""
    text = (raw_text or "").strip()

    # Date extraction (YYYY-MM-DD)
    date_match = re.search(r"\b(20\d{2}-\d{2}-\d{2})\b", text)
    claim_date = date_match.group(1) if date_match else None

    # Time extraction (HH:MM UTC or HH:MM)
    time_match = re.search(r"\b(\d{1,2}:\d{2}(?:\s*(?:UTC|GMT|IST|AM|PM))?)\b", text, re.IGNORECASE)
    claim_time = time_match.group(1).strip() if time_match else None

    # Quantity extraction (numbers with units/context)
    qty_match = re.search(
        r"\b(\d[\d,]*(?:\.\d+)?\s*(?:customers|residents|households|homes|vessels|trains|attendees|minutes|min))\b",
        text,
        re.IGNORECASE,
    )
    quantity = qty_match.group(1).strip() if qty_match else None

    # Location extraction (after 'at' or 'in' or 'near' or 'along')
    loc_match = re.search(
        r"\b(?:at|in|near|along)\s+([A-Z][A-Za-z0-9\-]+(?:\s+[A-Z0-9][A-Za-z0-9\-]+){0,3})",
        text,
    )
    location = loc_match.group(1).strip() if loc_match else None

    # Source attribution
    attr_match = re.search(
        r"(?:according to|from|claims?,?)\s+([A-Z][A-Za-z0-9\s\-]{2,40})",
        text,
    )
    if "Correction from" in text:
        corr_match = re.search(r"Correction from\s+([A-Za-z0-9\s\-]+?):", text)
        source_attr = corr_match.group(1).strip() if corr_match else source_handle
    elif attr_match:
        source_attr = attr_match.group(1).strip().rstrip(",.")
    else:
        source_attr = source_handle

    # Event label & action classification via transparent keyword rules
    lower = text.lower()
    if "explosion" in lower or "sabotage" in lower:
        event_label = "alleged_explosion_or_sabotage"
        action = "explosion / blackout" if "blackout" in lower else "sabotage / explosion"
    elif "no explosion" in lower or "correction" in lower or "restored" in lower:
        event_label = "official_correction_maintenance"
        action = "service restored / maintenance clarification"
    elif "breaker trip" in lower or "maintenance test" in lower:
        event_label = "maintenance_breaker_trip"
        action = "scheduled breaker trip"
    elif "crane collapse" in lower or "blocked" in lower:
        event_label = "alleged_crane_collapse_blockade"
        action = "crane collapse blocking channel"
    elif "fire" in lower or "destroying" in lower:
        event_label = "alleged_terminal_fire"
        action = "terminal fire destroying vessels"
    elif "inspection" in lower:
        event_label = "routine_inspection"
        action = "routine counterweight inspection"
    elif "signal delay" in lower:
        event_label = "transit_signal_delay"
        action = "signal delay"
    elif "lighting test" in lower:
        event_label = "civic_lighting_test"
        action = "street lighting test"
    else:
        event_label = "general_incident_claim"
        action = "reported event"

    # Subject heuristic
    subject_patterns = [
        r"(Northbridge Substation Bay-4)",
        r"(Sector-9 (?:central )?(?:District|power plant|substation))",
        r"(Harbor Berth Sector-7)",
        r"(East Channel (?:port terminal|shipping))",
        r"(Transit Line-2)",
        r"(Civic Plaza South)",
    ]
    subject: Optional[str] = None
    for pat in subject_patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            subject = m.group(1)
            break
    if not subject:
        subject = location or "Unattributed infrastructure subject"

    return {
        "raw_text": text,
        "subject": subject,
        "action": action,
        "location": location,
        "claim_date": claim_date,
        "claim_time": claim_time,
        "quantity": quantity,
        "event_label": event_label,
        "source_attribution": source_attr,
        "embedding": _embed_text(text),
        "extraction_method": "structured-nlp-schema-v1",
    }


def compare_claims(claim_a: Dict[str, Any], claim_b: Dict[str, Any]) -> Dict[str, Any]:
    """Compare two structured claims field-by-field and quantify narrative mutation."""
    changed: Dict[str, Dict[str, Optional[str]]] = {}
    unchanged: List[str] = []

    for field in CLAIM_FIELDS:
        val_a = (claim_a.get(field) or "").strip() or None
        val_b = (claim_b.get(field) or "").strip() or None
        if val_a == val_b:
            if val_a is not None:
                unchanged.append(field)
        else:
            changed[field] = {"from": val_a, "to": val_b}

    # Semantic cosine similarity
    emb_a = claim_a.get("embedding", [])
    emb_b = claim_b.get("embedding", [])
    sim = 0.0
    if emb_a and emb_b and len(emb_a) == len(emb_b):
        sim = round(max(0.0, min(1.0, sum(a * b for a, b in zip(emb_a, emb_b)))), 4)

    critical_fields = {"location", "quantity", "event_label", "action", "subject"}
    critical_changes = len(critical_fields.intersection(changed.keys()))
    if critical_changes >= 3:
        severity = "high"
    elif critical_changes >= 1:
        severity = "moderate"
    elif changed:
        severity = "low"
    else:
        severity = "none"

    if changed:
        summary_parts = [f"{k}: '{v['from']}' -> '{v['to']}'" for k, v in changed.items()]
        explanation = f"Detected {len(changed)} field-level claim mutation(s): " + "; ".join(summary_parts) + "."
    else:
        explanation = "No structured field changes detected between compared claims."

    return {
        "changed_fields": changed,
        "unchanged_fields": unchanged,
        "semantic_similarity": sim,
        "mutation_severity": severity,
        "explanation": explanation,
    }


def summarize_claim_mutations(claims: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Compare ordered claims sequentially and summarize mutation severity counts."""
    severity_counts = {"high": 0, "moderate": 0, "low": 0, "none": 0}
    transitions: List[Dict[str, Any]] = []
    for idx in range(1, len(claims)):
        diff = compare_claims(claims[idx - 1], claims[idx])
        sev = diff["mutation_severity"]
        severity_counts[sev if sev in severity_counts else "none"] += 1
        transitions.append(
            {
                "from_index": idx - 1,
                "to_index": idx,
                "mutation_severity": sev,
                "changed_fields": list(diff["changed_fields"].keys()),
                "semantic_similarity": diff["semantic_similarity"],
            }
        )
    return {
        "total_claims": len(claims),
        "comparisons_made": len(transitions),
        "severity_counts": severity_counts,
        "transitions": transitions,
    }
