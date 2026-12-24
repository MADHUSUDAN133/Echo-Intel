"""Evidence aggregation, independent media/context verdicts, and dual-queue prioritization."""

from __future__ import annotations

from typing import Any, Dict, List, Optional


def synthesize_incident_verdict(
    incident_events: List[Dict[str, Any]],
    evidences: List[Dict[str, Any]],
    mutations: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Compute independent media authenticity and claim/context verdicts with explicit uncertainty.

    Rules enforced:
    - Never use simplistic majority voting or blindly average uncalibrated confidence scores.
    - Never treat missing metadata as proof of manipulation.
    - Never use one model score as definitive proof.
    - Maintain separate media authenticity and claim/context dimensions.
    - Never treat uncertainty as proof of low urgency.
    """
    supporting = [e for e in evidences if e["evidence_direction"] == "SUPPORTS"]
    contradicting = [e for e in evidences if e["evidence_direction"] == "CONTRADICTS"]
    neutral = [e for e in evidences if e["evidence_direction"] in {"NEUTRAL", "UNKNOWN"}]

    # 1. Media Authenticity Dimension
    media_assets = [m for ev in incident_events for m in ev.get("media_assets", [])]
    tamper_anomalies = []
    consistent_media = []
    synthetic_audio = []

    for asset in media_assets:
        sig = asset.get("forensic_signals_json", {})
        ind = sig.get("tamper_indicator", "inconclusive")
        if ind == "localized_recompression_anomaly":
            tamper_anomalies.append(asset)
        elif ind in {"consistent_compression_profile", "sampled_frames_extracted"}:
            consistent_media.append(asset)
        if asset.get("media_type") == "audio":
            synthetic_audio.append(asset)

    # Check if forensic evidence records media manipulation vs consistency
    media_evidences = [e for e in evidences if "media" in e["evidence_type"] or "ela" in e["tool_name"]]
    if tamper_anomalies and len(media_evidences) >= 1:
        # Require forensic anomaly + corroboration or clear ELA spike, still never claim absolute proof
        media_label = "Likely manipulated"
    elif synthetic_audio and not consistent_media and len(incident_events) == 1:
        media_label = "Inconclusive"
    elif consistent_media and not tamper_anomalies:
        media_label = "Indicators consistent with authentic media"
    else:
        media_label = "Inconclusive"

    # 2. Claim / Context Dimension
    has_high_or_mod_mutation = any(m.get("mutation_severity") in {"high", "moderate"} for m in mutations)
    has_counter_evidence = len(contradicting) > 0
    has_official_correction = any(
        "correction" in (ev.get("caption_text") or "").lower()
        or ev.get("metadata_json", {}).get("official_bulletin")
        for ev in incident_events
    )

    if has_counter_evidence and has_high_or_mod_mutation:
        claim_label = "Misleading context" if media_label == "Indicators consistent with authentic media" else "Contradicted"
    elif has_official_correction and len(incident_events) > 1:
        claim_label = "Contradicted"
    elif has_high_or_mod_mutation:
        claim_label = "Misleading context"
    elif len(incident_events) <= 1 and not supporting and not contradicting:
        claim_label = "Unverified"
    elif supporting and not contradicting and not has_high_or_mod_mutation:
        claim_label = "Supported"
    else:
        claim_label = "Inconclusive"

    # 3. Explicit Uncertainty Calculation (transparent factor sum, not fake calibrated probability)
    uncertainty_reasons: List[str] = []
    uncertainty = 0.2

    if not media_assets:
        uncertainty += 0.15
        uncertainty_reasons.append("No attached visual/audio asset for cross-modal forensic check.")
    if any(not m.get("forensic_signals_json", {}).get("exif_present", True) for m in media_assets):
        uncertainty += 0.1
        uncertainty_reasons.append("Metadata absent on one or more media items (expected on social re-uploads; inconclusive).")
    if len(incident_events) <= 1:
        uncertainty += 0.25
        uncertainty_reasons.append("Single isolated observation; cross-feed corroboration not yet observed.")
    if not evidences:
        uncertainty += 0.35
        uncertainty_reasons.append("No completed forensic evidence items.")
    elif not contradicting and not supporting:
        uncertainty += 0.25
        uncertainty_reasons.append("Available evidence is neutral or uncorroborated.")
    if media_label == "Inconclusive":
        uncertainty += 0.15
        uncertainty_reasons.append("Media authenticity analysis returned inconclusive signals.")

    uncertainty = round(min(0.95, max(0.08, uncertainty)), 3)

    # 4. Explainable Campaign Prioritization (Dual Queue)
    feeds_covered = len({ev["feed_type"] for ev in incident_events})
    mutation_count = len(mutations)
    evidence_strength = min(1.0, (len(supporting) + len(contradicting) * 1.2) / 5.0)
    impact_hits = sum(
        1
        for ev in incident_events
        if any(kw in (ev.get("caption_text") or "").lower() for kw in ["explosion", "sabotage", "evacuation", "140000", "block", "fire"])
    )
    impact_factor = min(1.0, impact_hits / 2.0)

    priority_breakdown = {
        "evidence_strength": round(evidence_strength, 3),
        "related_events_factor": round(min(1.0, len(incident_events) / 5.0), 3),
        "feed_coverage_factor": round(min(1.0, feeds_covered / 3.0), 3),
        "narrative_mutation_factor": round(min(1.0, mutation_count / 3.0), 3),
        "uncertainty_factor": uncertainty,
        "impact_indicator_factor": round(impact_factor, 3),
    }

    priority_score = round(
        (
            priority_breakdown["evidence_strength"] * 0.24
            + priority_breakdown["related_events_factor"] * 0.18
            + priority_breakdown["feed_coverage_factor"] * 0.14
            + priority_breakdown["narrative_mutation_factor"] * 0.18
            + priority_breakdown["impact_indicator_factor"] * 0.16
            + priority_breakdown["uncertainty_factor"] * 0.10
        ),
        3,
    )

    # Dual Queue Routing:
    # - High Evidence Concern: corroborated contradictions, mutations, or tamper signals across multiple events/feeds
    # - High Uncertainty Concern: high uncertainty with active impact claims or inconclusive forensic state
    if (
        claim_label in {"Contradicted", "Misleading context"}
        or media_label in {"Likely manipulated", "Likely AI-generated"}
        or (len(contradicting) >= 1 and len(incident_events) >= 2)
    ):
        review_queue = "high_evidence_concern"
    elif uncertainty >= 0.45 or claim_label in {"Inconclusive", "Unverified"}:
        review_queue = "high_uncertainty_concern"
    else:
        review_queue = "standard_monitoring"

    explanation = (
        f"Media assessment: {media_label}. Claim/context assessment: {claim_label}. "
        f"Observed {len(incident_events)} event(s) across {feeds_covered} feed format(s) with "
        f"{len(mutations)} recorded claim mutation(s), {len(supporting)} supporting and "
        f"{len(contradicting)} contradicting evidence record(s). "
        f"Routed to '{review_queue}' (uncertainty={uncertainty:.2f}). Human investigator review required."
    )

    return {
        "media_authenticity_label": media_label,
        "claim_context_label": claim_label,
        "supporting_count": len(supporting),
        "contradicting_count": len(contradicting),
        "neutral_count": len(neutral),
        "uncertainty_score": uncertainty,
        "uncertainty_reasons": uncertainty_reasons,
        "priority_queue": review_queue,
        "priority_score": priority_score,
        "priority_breakdown": priority_breakdown,
        "explanation": explanation,
    }


def summarize_evidence_ledger(evidences: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Summarize evidence directions and enforce null uncalibrated reliability counts."""
    directions = {"SUPPORTS": 0, "CONTRADICTS": 0, "NEUTRAL": 0, "UNKNOWN": 0}
    uncalibrated_count = 0
    tools_used: set[str] = set()
    for ev in evidences:
        direction = str(ev.get("evidence_direction") or "UNKNOWN")
        directions[direction if direction in directions else "UNKNOWN"] += 1
        if ev.get("reliability") is None:
            uncalibrated_count += 1
        if ev.get("tool_name"):
            tools_used.add(str(ev["tool_name"]))
    return {
        "total_items": len(evidences),
        "directions": directions,
        "uncalibrated_reliability_count": uncalibrated_count,
        "distinct_tools": sorted(tools_used),
    }
