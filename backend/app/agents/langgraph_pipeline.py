"""LangGraph 7-agent adaptive investigation workflow for ECHOINTEL."""

from __future__ import annotations

import operator
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Annotated, Any, Dict, List, Optional, TypedDict

from langgraph.graph import END, StateGraph

from app.core.config import settings
from app.mosaic.incident_correlation.graph_engine import evaluate_incident_correlation
from app.mosaic.media_lineage.forensics import analyze_media_asset, compare_media_lineage
from app.mosaic.narrative_mutation.extractor import compare_claims, extract_structured_claim
from app.verdict.engine import synthesize_incident_verdict


@dataclass(frozen=True)
class ForensicActionSpec:
    """Registered forensic tool specification for utility-based adaptive planning."""

    action_name: str
    agent_name: str
    cost: float
    base_utility: float
    description: str


ACTION_CATALOG: Dict[str, ForensicActionSpec] = {
    "metadata_inspection": ForensicActionSpec(
        action_name="metadata_inspection",
        agent_name="MEDIA INVESTIGATOR",
        cost=0.5,
        base_utility=2.0,
        description="Inspect container metadata and format headers without treating missing metadata as proof.",
    ),
    "frame_extraction": ForensicActionSpec(
        action_name="frame_extraction",
        agent_name="MEDIA INVESTIGATOR",
        cost=1.4,
        base_utility=3.2,
        description="Selectively sample video frames and compute perceptual hashes.",
    ),
    "media_authenticity_analysis": ForensicActionSpec(
        action_name="media_authenticity_analysis",
        agent_name="MEDIA INVESTIGATOR",
        cost=1.6,
        base_utility=3.6,
        description="Run ELA residual variance and perceptual hashing on image/media assets.",
    ),
    "audio_transcription": ForensicActionSpec(
        action_name="audio_transcription",
        agent_name="MEDIA INVESTIGATOR",
        cost=1.5,
        base_utility=3.4,
        description="Extract acoustic spectral fingerprint and transcript signals from audio.",
    ),
    "claim_extraction": ForensicActionSpec(
        action_name="claim_extraction",
        agent_name="NARRATIVE INVESTIGATOR",
        cost=0.8,
        base_utility=3.8,
        description="Parse post caption or transcript into structured narrative claim fields.",
    ),
    "image_similarity": ForensicActionSpec(
        action_name="image_similarity",
        agent_name="CORRELATION INVESTIGATOR",
        cost=1.2,
        base_utility=3.5,
        description="Retrieve and compare perceptual/visual similarity against historical incident media.",
    ),
    "related_post_retrieval": ForensicActionSpec(
        action_name="related_post_retrieval",
        agent_name="CORRELATION INVESTIGATOR",
        cost=1.0,
        base_utility=3.7,
        description="Evaluate conservative multi-signal correlation with existing candidate incidents.",
    ),
    "counter_evidence_search": ForensicActionSpec(
        action_name="counter_evidence_search",
        agent_name="COUNTER-EVIDENCE INVESTIGATOR",
        cost=1.3,
        base_utility=4.0,
        description="Search incident pool for contradicting claims, official corrections, or inconsistencies.",
    ),
}


class InvestigationState(TypedDict):
    """Shared state passed across the 7 LangGraph investigation nodes."""

    event: Dict[str, Any]
    existing_incidents: List[Dict[str, Any]]
    mode: str  # adaptive_mosaic | fixed_multimodal | fixed_multiagent | single_detector
    max_steps: int
    cost_budget: float

    # Accumulated artifacts
    executed_actions: List[str]
    step_count: int
    spent_cost: float
    next_action: Optional[str]
    stopping_reason: Optional[str]

    analyzed_media: List[Dict[str, Any]]
    extracted_claim: Optional[Dict[str, Any]]
    correlation_result: Optional[Dict[str, Any]]
    evidences: Annotated[List[Dict[str, Any]], operator.add]
    trace_logs: Annotated[List[Dict[str, Any]], operator.add]
    verdict: Optional[Dict[str, Any]]


def _select_next_action(state: InvestigationState) -> tuple[Optional[str], Optional[str]]:
    """Transparent utility-per-cost planner with stopping criteria."""
    executed = set(state.get("executed_actions", []))
    spent = state.get("spent_cost", 0.0)
    budget = state.get("cost_budget", settings.planner_cost_budget)
    step_count = state.get("step_count", 0)
    max_steps = state.get("max_steps", settings.planner_max_steps)

    if step_count >= max_steps:
        return None, f"Reached step cap ({max_steps})."
    if spent >= budget:
        return None, f"Exhausted tool-call cost budget ({budget:.1f})."

    ev = state["event"]
    media_list = ev.get("media", [])
    has_video = any(m.get("media_type") == "video" for m in media_list)
    has_image = any(m.get("media_type") == "image" for m in media_list)
    has_audio = any(m.get("media_type") == "audio" for m in media_list)
    has_text = bool((ev.get("caption_text") or "").strip())

    mode = state.get("mode", "adaptive_mosaic")

    # Single detector baseline: only runs media_authenticity_analysis (or claim_extraction if text-only)
    if mode == "single_detector":
        if (has_image or has_video) and "media_authenticity_analysis" not in executed:
            return "media_authenticity_analysis", None
        if not (has_image or has_video) and has_text and "claim_extraction" not in executed:
            return "claim_extraction", None
        return None, "Single-detector baseline completed isolated item check."

    # Adaptive utility scoring based on modality availability & information need
    candidates: List[tuple[float, str]] = []
    for action_name, spec in ACTION_CATALOG.items():
        if action_name in executed:
            continue
        if spent + spec.cost > budget:
            continue

        # Filter inapplicable modality actions cleanly (adaptive efficiency!)
        if action_name == "frame_extraction" and not has_video:
            continue
        if action_name == "audio_transcription" and not has_audio:
            continue
        if action_name in {"media_authenticity_analysis", "image_similarity"} and not (has_image or has_video):
            if mode == "adaptive_mosaic":
                continue
        if action_name == "metadata_inspection" and not media_list:
            if mode == "adaptive_mosaic":
                continue
        if action_name == "claim_extraction" and not has_text and not has_audio:
            continue

        # Information-need utility bonus (heuristic, explicitly NOT calibrated probability)
        utility = spec.base_utility
        if action_name == "claim_extraction" and has_text:
            utility += 1.5
        if action_name == "related_post_retrieval" and "claim_extraction" in executed:
            utility += 1.3
        if action_name == "counter_evidence_search" and (state.get("correlation_result") or {}).get("matched_incident_id"):
            utility += 1.8
        elif action_name == "counter_evidence_search" and mode == "adaptive_mosaic" and not state.get("existing_incidents"):
            # Skip expensive counter-evidence search if zero prior incidents exist in empty DB
            utility -= 2.5

        if mode == "fixed_multiagent":
            # Fixed pipeline runs everything available sequentially regardless of utility threshold
            score = 10.0 - spec.cost
        else:
            score = utility / max(0.25, spec.cost)

        if score > 0.6:
            candidates.append((score, action_name))

    if not candidates:
        return None, "All high-utility applicable forensic actions completed within budget."

    candidates.sort(reverse=True)
    return candidates[0][1], None


def sentinel_node(state: InvestigationState) -> Dict[str, Any]:
    """Agent 1: SENTINEL — normalizes incoming feed event and initiates investigation."""
    t0 = time.perf_counter()
    ev = state["event"]
    duration_ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "step_count": state.get("step_count", 0) + 1,
        "trace_logs": [
            {
                "step_index": 1,
                "agent_name": "SENTINEL",
                "tool_name": "event_normalizer",
                "input_json": {"external_id": ev.get("external_id"), "feed_type": ev.get("feed_type")},
                "output_json": {"normalized_content_type": ev.get("content_type"), "media_count": len(ev.get("media", []))},
                "reason": "Normalized incoming simulated feed event and initialized MOSAIC investigation state.",
                "duration_ms": duration_ms,
                "action_cost": 0.1,
                "evidence_generated_count": 0,
                "execution_status": "completed",
            }
        ],
    }


def planner_node(state: InvestigationState) -> Dict[str, Any]:
    """Agent 5: INVESTIGATION PLANNER — selects the next highest-utility forensic action."""
    t0 = time.perf_counter()
    next_act, stop_reason = _select_next_action(state)
    duration_ms = round((time.perf_counter() - t0) * 1000, 2)
    step_idx = len(state.get("trace_logs", [])) + 1

    if next_act is None:
        return {
            "next_action": None,
            "stopping_reason": stop_reason,
            "trace_logs": [
                {
                    "step_index": step_idx,
                    "agent_name": "INVESTIGATION PLANNER",
                    "tool_name": "stopping_evaluator",
                    "input_json": {
                        "executed": state.get("executed_actions", []),
                        "spent_cost": round(state.get("spent_cost", 0.0), 2),
                    },
                    "output_json": {"decision": "stop", "reason": stop_reason},
                    "reason": stop_reason or "Stopping criteria satisfied.",
                    "duration_ms": duration_ms,
                    "action_cost": 0.0,
                    "evidence_generated_count": 0,
                    "execution_status": "completed",
                }
            ],
        }

    spec = ACTION_CATALOG[next_act]
    return {
        "next_action": next_act,
        "trace_logs": [
            {
                "step_index": step_idx,
                "agent_name": "INVESTIGATION PLANNER",
                "tool_name": "utility_action_selector",
                "input_json": {
                    "spent_cost": round(state.get("spent_cost", 0.0), 2),
                    "remaining_budget": round(state.get("cost_budget", 10.0) - state.get("spent_cost", 0.0), 2),
                },
                "output_json": {"selected_action": next_act, "target_agent": spec.agent_name, "action_cost": spec.cost},
                "reason": f"Selected '{next_act}' ({spec.description})",
                "duration_ms": duration_ms,
                "action_cost": 0.0,
                "evidence_generated_count": 0,
                "execution_status": "completed",
            }
        ],
    }


def media_investigator_node(state: InvestigationState) -> Dict[str, Any]:
    """Agent 2: MEDIA INVESTIGATOR — examines images, video frames, audio, and metadata."""
    t0 = time.perf_counter()
    action = state["next_action"] or "media_authenticity_analysis"
    spec = ACTION_CATALOG[action]
    ev = state["event"]
    media_items = ev.get("media", [])
    analyzed = list(state.get("analyzed_media", []))
    new_evidences: List[Dict[str, Any]] = []

    if not analyzed and media_items:
        for item in media_items:
            res = analyze_media_asset(item["media_type"], Path(item["file_path"]), item.get("metadata", {}))
            res["file_path"] = item["file_path"]
            res["metadata"] = item.get("metadata", {})
            analyzed.append(res)

    if action == "metadata_inspection":
        exif_flags = [bool(m.get("forensic_signals", {}).get("exif_present")) for m in analyzed]
        new_evidences.append(
            {
                "tool_name": "metadata_inspection",
                "evidence_type": "container_metadata",
                "finding": f"EXIF/container metadata present={any(exif_flags)} across {len(analyzed)} media item(s).",
                "evidence_direction": "NEUTRAL",
                "reliability": None,
                "explanation": "Missing metadata is common after platform re-encoding and is never treated as proof of manipulation.",
                "provenance_json": {"exif_flags": exif_flags},
            }
        )
    elif action == "frame_extraction":
        total_frames = sum(len(m.get("frame_hashes", [])) for m in analyzed)
        new_evidences.append(
            {
                "tool_name": "frame_extraction",
                "evidence_type": "video_frame_lineage",
                "finding": f"Sampled {total_frames} representative keyframes with perceptual hashes.",
                "evidence_direction": "NEUTRAL",
                "reliability": None,
                "explanation": "Selective keyframe sampling enables cross-version video matching within RTX 4050 memory limits.",
                "provenance_json": {"sampled_frames": total_frames},
            }
        )
    elif action == "audio_transcription":
        audio_items = [m for m in analyzed if m.get("media_type") == "audio"]
        for am in audio_items:
            sig = am.get("forensic_signals", {})
            new_evidences.append(
                {
                    "tool_name": "audio_transcription",
                    "evidence_type": "audio_spectral_profile",
                    "finding": (
                        f"Audio fingerprint {am.get('audio_fingerprint')} "
                        f"(spectral centroid {sig.get('spectral_centroid_hz')} Hz). "
                        f"Preview: {sig.get('transcript_preview') or 'No speech transcript available'}"
                    ),
                    "evidence_direction": "NEUTRAL",
                    "reliability": None,
                    "explanation": "Audio spectral profile extracted for cross-modal claim correlation; does not establish synthetic origin alone.",
                    "provenance_json": {"fingerprint": am.get("audio_fingerprint"), "duration_sec": am.get("duration_sec")},
                }
            )
    else:  # media_authenticity_analysis
        for m in analyzed:
            sig = m.get("forensic_signals", {})
            ind = sig.get("tamper_indicator", "inconclusive")
            if ind == "localized_recompression_anomaly":
                direction = "CONTRADICTS"
                finding = (
                    f"Localized ELA recompression variance detected (block_std={sig.get('ela_block_std')}, "
                    f"peak_ratio={sig.get('ela_peak_ratio')})."
                )
            elif ind in {"consistent_compression_profile", "sampled_frames_extracted"}:
                direction = "SUPPORTS"
                finding = f"Compression and perceptual structure consistent ({ind})."
            else:
                direction = "UNKNOWN"
                finding = f"Media forensic indicators inconclusive ({ind})."
            new_evidences.append(
                {
                    "tool_name": "media_authenticity_analysis",
                    "evidence_type": "media_forensics_ela",
                    "finding": finding,
                    "evidence_direction": direction,
                    "reliability": None,
                    "explanation": "ELA and perceptual hashing provide investigative signals; single detector outputs are never definitive proof.",
                    "provenance_json": sig,
                }
            )

    duration_ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "analyzed_media": analyzed,
        "executed_actions": state.get("executed_actions", []) + [action],
        "step_count": state.get("step_count", 0) + 1,
        "spent_cost": round(state.get("spent_cost", 0.0) + spec.cost, 3),
        "evidences": new_evidences,
        "trace_logs": [
            {
                "step_index": len(state.get("trace_logs", [])) + 1,
                "agent_name": spec.agent_name,
                "tool_name": action,
                "input_json": {"media_count": len(media_items)},
                "output_json": {"evidences_recorded": len(new_evidences), "media_analyzed": len(analyzed)},
                "reason": spec.description,
                "duration_ms": duration_ms,
                "action_cost": spec.cost,
                "evidence_generated_count": len(new_evidences),
                "execution_status": "completed",
            }
        ],
    }


def narrative_investigator_node(state: InvestigationState) -> Dict[str, Any]:
    """Agent 3: NARRATIVE INVESTIGATOR — extracts structured claims and field-level context."""
    t0 = time.perf_counter()
    action = state["next_action"] or "claim_extraction"
    spec = ACTION_CATALOG[action]
    ev = state["event"]
    claim = extract_structured_claim(ev.get("caption_text", ""), ev.get("source_handle"))

    new_evidences = [
        {
            "tool_name": "claim_extraction",
            "evidence_type": "narrative_claim_structure",
            "finding": (
                f"Extracted claim '{claim.get('event_label')}' | subject='{claim.get('subject')}' | "
                f"location='{claim.get('location')}' | quantity='{claim.get('quantity')}'."
            ),
            "evidence_direction": "NEUTRAL",
            "reliability": None,
            "explanation": "Structured field extraction enables deterministic comparison of narrative mutations across posts.",
            "provenance_json": {k: v for k, v in claim.items() if k != "embedding"},
        }
    ]
    duration_ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "extracted_claim": claim,
        "executed_actions": state.get("executed_actions", []) + [action],
        "step_count": state.get("step_count", 0) + 1,
        "spent_cost": round(state.get("spent_cost", 0.0) + spec.cost, 3),
        "evidences": new_evidences,
        "trace_logs": [
            {
                "step_index": len(state.get("trace_logs", [])) + 1,
                "agent_name": spec.agent_name,
                "tool_name": action,
                "input_json": {"caption_length": len(ev.get("caption_text", ""))},
                "output_json": {
                    "event_label": claim.get("event_label"),
                    "location": claim.get("location"),
                    "quantity": claim.get("quantity"),
                },
                "reason": spec.description,
                "duration_ms": duration_ms,
                "action_cost": spec.cost,
                "evidence_generated_count": len(new_evidences),
                "execution_status": "completed",
            }
        ],
    }


def correlation_investigator_node(state: InvestigationState) -> Dict[str, Any]:
    """Agent 4: CORRELATION INVESTIGATOR — computes media lineage and conservative incident clustering."""
    t0 = time.perf_counter()
    action = state["next_action"] or "related_post_retrieval"
    spec = ACTION_CATALOG[action]
    ev = state["event"]
    analyzed_media = state.get("analyzed_media", [])
    claim = state.get("extracted_claim")
    existing_incidents = state.get("existing_incidents", [])
    new_evidences: List[Dict[str, Any]] = []
    correlation_result = state.get("correlation_result")

    if action == "image_similarity":
        best_match: Optional[Dict[str, Any]] = None
        for inc in existing_incidents:
            for em in inc.get("media_assets", []):
                for cm in analyzed_media:
                    if cm.get("media_type") in {"image", "video"} and em.get("media_type") in {"image", "video"}:
                        comp = compare_media_lineage(cm, em)
                        if best_match is None or comp["combined_similarity"] > best_match["combined_similarity"]:
                            best_match = {"incident_id": str(inc["id"]), "incident_title": inc["title"], **comp}
        if best_match and best_match["is_candidate_lineage"]:
            new_evidences.append(
                {
                    "tool_name": "image_similarity",
                    "evidence_type": "cross_modal_media_lineage",
                    "finding": f"Candidate visual lineage ({best_match['combined_similarity']:.2f}) with incident '{best_match['incident_title']}'.",
                    "evidence_direction": "SUPPORTS",
                    "reliability": None,
                    "explanation": best_match["explanation"],
                    "provenance_json": best_match,
                }
            )
        else:
            new_evidences.append(
                {
                    "tool_name": "image_similarity",
                    "evidence_type": "cross_modal_media_lineage",
                    "finding": "No high-confidence perceptual match in prior incident media pool.",
                    "evidence_direction": "NEUTRAL",
                    "reliability": None,
                    "explanation": "Conservative threshold prevents merging unrelated visual assets.",
                    "provenance_json": best_match or {},
                }
            )
    else:  # related_post_retrieval
        # Prepare dummy IDs for correlation scoring before DB persistence
        media_for_corr = [{**m, "id": m.get("id", f"temp-m-{i}")} for i, m in enumerate(analyzed_media)]
        claim_for_corr = {**claim, "id": claim.get("id", "temp-c-0")} if claim else None
        correlation_result = evaluate_incident_correlation(ev, media_for_corr, claim_for_corr, existing_incidents)
        if correlation_result["matched_incident_id"]:
            new_evidences.append(
                {
                    "tool_name": "related_post_retrieval",
                    "evidence_type": "incident_correlation",
                    "finding": f"Correlated with existing incident (score={correlation_result['correlation_score']:.2f}).",
                    "evidence_direction": "SUPPORTS",
                    "reliability": None,
                    "explanation": " ".join(correlation_result["reasons"]),
                    "provenance_json": correlation_result,
                }
            )
        else:
            new_evidences.append(
                {
                    "tool_name": "related_post_retrieval",
                    "evidence_type": "incident_correlation",
                    "finding": "No corroborated match above multi-signal threshold; assigning new candidate incident.",
                    "evidence_direction": "NEUTRAL",
                    "reliability": None,
                    "explanation": "MOSAIC refuses to merge incidents on a single weak signal.",
                    "provenance_json": correlation_result,
                }
            )

    duration_ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "correlation_result": correlation_result,
        "executed_actions": state.get("executed_actions", []) + [action],
        "step_count": state.get("step_count", 0) + 1,
        "spent_cost": round(state.get("spent_cost", 0.0) + spec.cost, 3),
        "evidences": new_evidences,
        "trace_logs": [
            {
                "step_index": len(state.get("trace_logs", [])) + 1,
                "agent_name": spec.agent_name,
                "tool_name": action,
                "input_json": {"candidate_incidents": len(existing_incidents)},
                "output_json": {
                    "matched_incident_id": correlation_result.get("matched_incident_id") if correlation_result else None,
                    "evidences_recorded": len(new_evidences),
                },
                "reason": spec.description,
                "duration_ms": duration_ms,
                "action_cost": spec.cost,
                "evidence_generated_count": len(new_evidences),
                "execution_status": "completed",
            }
        ],
    }


def counter_evidence_node(state: InvestigationState) -> Dict[str, Any]:
    """Agent 6: COUNTER-EVIDENCE INVESTIGATOR — searches for contradicting evidence & mutations."""
    t0 = time.perf_counter()
    action = state["next_action"] or "counter_evidence_search"
    spec = ACTION_CATALOG[action]
    ev = state["event"]
    claim = state.get("extracted_claim")
    corr = state.get("correlation_result") or {}
    matched_id = corr.get("matched_incident_id")
    existing_incidents = state.get("existing_incidents", [])

    new_evidences: List[Dict[str, Any]] = []
    matched_inc = next((i for i in existing_incidents if str(i["id"]) == matched_id), None)

    if matched_inc and claim:
        # Compare against earlier claims in the matched incident
        for prior_claim in matched_inc.get("claims", []):
            diff = compare_claims(prior_claim, claim)
            if diff["mutation_severity"] in {"moderate", "high"}:
                new_evidences.append(
                    {
                        "tool_name": "counter_evidence_search",
                        "evidence_type": "narrative_contradiction",
                        "finding": (
                            f"Field mutation vs earlier claim ({diff['mutation_severity']}): "
                            f"{diff['explanation']}"
                        ),
                        "evidence_direction": "CONTRADICTS",
                        "reliability": None,
                        "explanation": "Substantial shift in location, quantity, or event label compared to earlier observed version.",
                        "provenance_json": {"changed_fields": diff["changed_fields"]},
                    }
                )
                break

        # Check if current or prior events carry an official correction bulletin
        raw_lower = (ev.get("caption_text") or "").lower()
        if "correction" in raw_lower or "no explosion" in raw_lower or ev.get("metadata", {}).get("official_bulletin"):
            new_evidences.append(
                {
                    "tool_name": "counter_evidence_search",
                    "evidence_type": "official_bulletin_contradiction",
                    "finding": "Official bulletin / correction statement contradicts escalating incident claims.",
                    "evidence_direction": "CONTRADICTS",
                    "reliability": None,
                    "explanation": "Observed corrective bulletin provides explicit counter-evidence against escalated claims.",
                    "provenance_json": {"source_handle": ev.get("source_handle")},
                }
            )

    if not new_evidences:
        new_evidences.append(
            {
                "tool_name": "counter_evidence_search",
                "evidence_type": "counter_evidence_lookup",
                "finding": "No direct contradicting bulletin found within simulated incident archive.",
                "evidence_direction": "UNKNOWN",
                "reliability": None,
                "explanation": "Absence of contradicting records in local archive does not verify the claim.",
                "provenance_json": {"searched_incidents": len(existing_incidents)},
            }
        )

    duration_ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "executed_actions": state.get("executed_actions", []) + [action],
        "step_count": state.get("step_count", 0) + 1,
        "spent_cost": round(state.get("spent_cost", 0.0) + spec.cost, 3),
        "evidences": new_evidences,
        "trace_logs": [
            {
                "step_index": len(state.get("trace_logs", [])) + 1,
                "agent_name": spec.agent_name,
                "tool_name": action,
                "input_json": {"matched_incident_id": matched_id},
                "output_json": {"counter_evidences": len(new_evidences)},
                "reason": spec.description,
                "duration_ms": duration_ms,
                "action_cost": spec.cost,
                "evidence_generated_count": len(new_evidences),
                "execution_status": "completed",
            }
        ],
    }


def verdict_priority_node(state: InvestigationState) -> Dict[str, Any]:
    """Agent 7: VERDICT AND PRIORITY AGENT — produces explainable dual verdict and review queue."""
    t0 = time.perf_counter()
    ev = state["event"]
    corr = state.get("correlation_result") or {}
    matched_id = corr.get("matched_incident_id")
    existing_incidents = state.get("existing_incidents", [])
    matched_inc = next((i for i in existing_incidents if str(i["id"]) == matched_id), None)

    combined_events = list(matched_inc.get("events", [])) if matched_inc else []
    combined_events.append(
        {
            **ev,
            "media_assets": [
                {
                    "media_type": m["media_type"],
                    "forensic_signals_json": m.get("forensic_signals", {}),
                }
                for m in state.get("analyzed_media", [])
            ],
            "metadata_json": ev.get("metadata", {}),
        }
    )
    combined_evidences = (list(matched_inc.get("evidences", [])) if matched_inc else []) + list(state.get("evidences", []))
    combined_mutations = list(matched_inc.get("mutations", [])) if matched_inc else []

    verdict = synthesize_incident_verdict(combined_events, combined_evidences, combined_mutations)
    duration_ms = round((time.perf_counter() - t0) * 1000, 2)

    return {
        "verdict": verdict,
        "trace_logs": [
            {
                "step_index": len(state.get("trace_logs", [])) + 1,
                "agent_name": "VERDICT AND PRIORITY AGENT",
                "tool_name": "verdict_synthesizer",
                "input_json": {"total_evidences": len(combined_evidences), "total_events": len(combined_events)},
                "output_json": {
                    "media_authenticity": verdict["media_authenticity_label"],
                    "claim_context": verdict["claim_context_label"],
                    "review_queue": verdict["priority_queue"],
                    "uncertainty": verdict["uncertainty_score"],
                },
                "reason": "Synthesized independent media and context verdicts with explicit uncertainty and queue assignment.",
                "duration_ms": duration_ms,
                "action_cost": 0.1,
                "evidence_generated_count": 0,
                "execution_status": "completed",
            }
        ],
    }


def _route_from_planner(state: InvestigationState) -> str:
    action = state.get("next_action")
    if action is None:
        return "verdict_priority"
    spec = ACTION_CATALOG[action]
    if spec.agent_name == "MEDIA INVESTIGATOR":
        return "media_investigator"
    if spec.agent_name == "NARRATIVE INVESTIGATOR":
        return "narrative_investigator"
    if spec.agent_name == "CORRELATION INVESTIGATOR":
        return "correlation_investigator"
    return "counter_evidence_investigator"


def build_investigation_graph():
    """Compile the 7-agent LangGraph investigation workflow."""
    graph = StateGraph(InvestigationState)

    graph.add_node("sentinel", sentinel_node)
    graph.add_node("investigation_planner", planner_node)
    graph.add_node("media_investigator", media_investigator_node)
    graph.add_node("narrative_investigator", narrative_investigator_node)
    graph.add_node("correlation_investigator", correlation_investigator_node)
    graph.add_node("counter_evidence_investigator", counter_evidence_node)
    graph.add_node("verdict_priority", verdict_priority_node)

    graph.set_entry_point("sentinel")
    graph.add_edge("sentinel", "investigation_planner")
    graph.add_conditional_edges(
        "investigation_planner",
        _route_from_planner,
        {
            "media_investigator": "media_investigator",
            "narrative_investigator": "narrative_investigator",
            "correlation_investigator": "correlation_investigator",
            "counter_evidence_investigator": "counter_evidence_investigator",
            "verdict_priority": "verdict_priority",
        },
    )
    graph.add_edge("media_investigator", "investigation_planner")
    graph.add_edge("narrative_investigator", "investigation_planner")
    graph.add_edge("correlation_investigator", "investigation_planner")
    graph.add_edge("counter_evidence_investigator", "investigation_planner")
    graph.add_edge("verdict_priority", END)

    return graph.compile()


compiled_investigation_graph = build_investigation_graph()


def run_langgraph_investigation(
    event_payload: Dict[str, Any],
    existing_incidents: List[Dict[str, Any]],
    mode: str = "adaptive_mosaic",
    max_steps: Optional[int] = None,
    cost_budget: Optional[float] = None,
) -> InvestigationState:
    """Execute the compiled LangGraph investigation workflow synchronously."""
    initial_state: InvestigationState = {
        "event": event_payload,
        "existing_incidents": existing_incidents,
        "mode": mode,
        "max_steps": max_steps or settings.planner_max_steps,
        "cost_budget": cost_budget or settings.planner_cost_budget,
        "executed_actions": [],
        "step_count": 0,
        "spent_cost": 0.0,
        "next_action": None,
        "stopping_reason": None,
        "analyzed_media": [],
        "extracted_claim": None,
        "correlation_result": None,
        "evidences": [],
        "trace_logs": [],
        "verdict": None,
    }
    return compiled_investigation_graph.invoke(initial_state)
