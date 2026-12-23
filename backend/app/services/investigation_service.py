"""Orchestration service connecting feed ingestion, LangGraph, MOSAIC, and database persistence."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.agents.langgraph_pipeline import run_langgraph_investigation
from app.api.schemas.api_schemas import EventIngestRequest
from app.models.entities import (
    Claim,
    ClaimMutation,
    Event,
    Evidence,
    Feed,
    GraphRelationship,
    Incident,
    Investigation,
    InvestigationAction,
    MediaAsset,
    ReviewerDecision,
    Verdict,
)
from app.mosaic.incident_correlation.graph_engine import build_incident_networkx_graph
from app.mosaic.media_lineage.forensics import compare_media_lineage
from app.mosaic.narrative_mutation.extractor import compare_claims
from app.verdict.engine import synthesize_incident_verdict


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def get_or_create_feed(db: Session, feed_name: str, feed_type: str, is_synthetic: bool = True) -> Feed:
    feed = db.scalar(select(Feed).where(Feed.name == feed_name))
    if feed:
        return feed
    adapter_map = {
        "social": "simulated-social-v1",
        "messaging": "simulated-messaging-v1",
        "video": "simulated-video-v1",
    }
    feed = Feed(
        name=feed_name,
        feed_type=feed_type,
        adapter_name=adapter_map.get(feed_type, "organizer-sandbox-json"),
        is_active=True,
        is_synthetic=is_synthetic,
        events_ingested=0,
        last_polled_at=utcnow(),
        config_json={"replaceable_adapter": True},
    )
    db.add(feed)
    db.flush()
    return feed


def ingest_event_record(db: Session, req: EventIngestRequest) -> tuple[Event, bool]:
    """Persist an incoming normalized event idempotently by external_id."""
    existing = db.scalar(select(Event).where(Event.external_id == req.external_id))
    if existing:
        return existing, False

    feed = get_or_create_feed(db, req.feed_name, req.feed_type, is_synthetic=req.is_synthetic)
    feed.events_ingested += 1
    feed.last_polled_at = utcnow()

    ev = Event(
        external_id=req.external_id,
        feed_id=feed.id,
        feed_type=req.feed_type,
        content_type=req.content_type,
        source_handle=req.source_handle,
        caption_text=req.caption_text,
        language=req.language,
        source_timestamp=req.source_timestamp,
        observed_timestamp=req.observed_timestamp or utcnow(),
        processing_status="queued" if req.auto_investigate else "ingested",
        priority=req.priority,
        is_synthetic=req.is_synthetic,
        scenario_id=req.scenario_id,
        ground_truth_label=req.ground_truth_label,
        metadata_json={
            **req.metadata,
            "pending_media": [m.model_dump() for m in req.media],
        },
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return ev, True


def _serialize_existing_incidents(db: Session, exclude_event_id: uuid.UUID) -> List[Dict[str, Any]]:
    """Load current incidents with media, claims, evidences, and mutations for correlation."""
    incidents = db.scalars(
        select(Incident).options(
            selectinload(Incident.events).selectinload(Event.media_assets),
            selectinload(Incident.events).selectinload(Event.claims),
            selectinload(Incident.evidences),
        )
    ).all()

    serialized: List[Dict[str, Any]] = []
    for inc in incidents:
        inc_events = [e for e in inc.events if e.id != exclude_event_id]
        inc_media = []
        inc_claims = []
        serialized_events = []
        for e in inc_events:
            assets_dicts = [
                {
                    "id": str(m.id),
                    "media_type": m.media_type,
                    "sha256": m.sha256,
                    "phash": m.phash,
                    "dhash": m.dhash,
                    "frame_hashes": m.frame_hashes_json,
                    "embedding": m.embedding_json,
                    "forensic_signals_json": m.forensic_signals_json,
                }
                for m in e.media_assets
            ]
            claims_dicts = [
                {
                    "id": str(c.id),
                    "raw_text": c.raw_text,
                    "subject": c.subject,
                    "action": c.action,
                    "location": c.location,
                    "claim_date": c.claim_date,
                    "claim_time": c.claim_time,
                    "quantity": c.quantity,
                    "event_label": c.event_label,
                    "source_attribution": c.source_attribution,
                    "embedding": c.embedding_json,
                    "created_at": c.created_at,
                }
                for c in e.claims
            ]
            inc_media.extend(assets_dicts)
            inc_claims.extend(claims_dicts)
            serialized_events.append(
                {
                    "id": str(e.id),
                    "feed_type": e.feed_type,
                    "caption_text": e.caption_text,
                    "observed_timestamp": e.observed_timestamp,
                    "metadata_json": e.metadata_json,
                    "media_assets": assets_dicts,
                }
            )

        muts = db.scalars(select(ClaimMutation).where(ClaimMutation.incident_id == inc.id)).all()
        serialized.append(
            {
                "id": str(inc.id),
                "title": inc.title,
                "events": serialized_events,
                "media_assets": inc_media,
                "claims": inc_claims,
                "evidences": [
                    {
                        "evidence_type": evd.evidence_type,
                        "tool_name": evd.tool_name,
                        "evidence_direction": evd.evidence_direction,
                    }
                    for evd in inc.evidences
                ],
                "mutations": [
                    {"mutation_severity": m.mutation_severity, "changed_fields_json": m.changed_fields_json}
                    for m in muts
                ],
            }
        )
    return serialized


def execute_investigation_for_event(
    db: Session,
    event_id: uuid.UUID,
    mode: str = "adaptive_mosaic",
    existing_investigation_id: Optional[uuid.UUID] = None,
) -> Investigation:
    """Run the 7-agent LangGraph investigation for an event and persist full provenance."""
    ev = db.scalar(
        select(Event)
        .options(selectinload(Event.media_assets), selectinload(Event.claims))
        .where(Event.id == event_id)
    )
    if ev is None:
        raise ValueError(f"Event {event_id} not found")

    if existing_investigation_id:
        inv = db.get(Investigation, existing_investigation_id)
        if inv is None:
            raise ValueError(f"Investigation {existing_investigation_id} not found")
        inv.status = "running"
    else:
        inv = Investigation(
            event_id=ev.id,
            mode=mode,
            status="running",
        )
        db.add(inv)

    ev.processing_status = "investigating"
    db.commit()
    db.refresh(inv)

    try:
        pending_media = ev.metadata_json.get("pending_media", [])
        if not pending_media and ev.media_assets:
            pending_media = [
                {"media_type": m.media_type, "file_path": m.storage_path, "metadata": m.metadata_json}
                for m in ev.media_assets
            ]

        event_payload = {
            "id": str(ev.id),
            "external_id": ev.external_id,
            "feed_type": ev.feed_type,
            "content_type": ev.content_type,
            "source_handle": ev.source_handle,
            "caption_text": ev.caption_text,
            "source_timestamp": ev.source_timestamp.isoformat() if ev.source_timestamp else None,
            "observed_timestamp": ev.observed_timestamp.isoformat(),
            "metadata": ev.metadata_json,
            "media": pending_media,
        }

        existing_incidents = _serialize_existing_incidents(db, ev.id)
        final_state = run_langgraph_investigation(event_payload, existing_incidents, mode=mode)

        # Persist MediaAssets if not yet created for this event
        persisted_media: List[MediaAsset] = list(ev.media_assets)
        if not persisted_media:
            for m in final_state.get("analyzed_media", []):
                asset = MediaAsset(
                    event_id=ev.id,
                    media_type=m["media_type"],
                    storage_path=str(m.get("file_path", "")),
                    sha256=m["sha256"],
                    phash=m.get("phash"),
                    dhash=m.get("dhash"),
                    audio_fingerprint=m.get("audio_fingerprint"),
                    width=m.get("width"),
                    height=m.get("height"),
                    duration_sec=m.get("duration_sec"),
                    frame_hashes_json=m.get("frame_hashes", []),
                    embedding_json=m.get("embedding", []),
                    forensic_signals_json=m.get("forensic_signals", {}),
                    metadata_json=m.get("metadata", {}),
                )
                db.add(asset)
                persisted_media.append(asset)

        # Persist Claim if extracted and not yet created
        persisted_claim: Optional[Claim] = ev.claims[0] if ev.claims else None
        extracted = final_state.get("extracted_claim")
        if persisted_claim is None and extracted:
            persisted_claim = Claim(
                event_id=ev.id,
                raw_text=extracted["raw_text"],
                subject=extracted.get("subject"),
                action=extracted.get("action"),
                location=extracted.get("location"),
                claim_date=extracted.get("claim_date"),
                claim_time=extracted.get("claim_time"),
                quantity=extracted.get("quantity"),
                event_label=extracted.get("event_label"),
                source_attribution=extracted.get("source_attribution"),
                embedding_json=extracted.get("embedding", []),
                extraction_method=extracted.get("extraction_method", "structured-nlp"),
            )
            db.add(persisted_claim)

        db.flush()

        # Assign or create Incident
        corr = final_state.get("correlation_result") or {}
        matched_inc_id_str = corr.get("matched_incident_id")
        incident: Optional[Incident] = None
        if matched_inc_id_str:
            incident = db.get(Incident, uuid.UUID(matched_inc_id_str))

        if incident is None:
            count_inc = db.scalar(select(func.count(Incident.id))) or 0
            inc_code = f"INC-{count_inc + 1:04d}"
            title_subject = (extracted.get("subject") if extracted else None) or ev.external_id
            title_event = (extracted.get("event_label") if extracted else None) or "Candidate Incident"
            incident = Incident(
                incident_code=inc_code,
                title=f"{title_subject} — {title_event.replace('_', ' ').title()}",
                summary=ev.caption_text[:320] if ev.caption_text else f"Incident initialized from {ev.external_id}",
                scenario_family=ev.metadata_json.get("scenario_family") or ev.scenario_id,
                is_synthetic=ev.is_synthetic,
                status="active",
                earliest_observed_at=ev.observed_timestamp,
                latest_observed_at=ev.observed_timestamp,
            )
            db.add(incident)
            db.flush()
        else:
            if incident.earliest_observed_at is None or ev.observed_timestamp < incident.earliest_observed_at:
                incident.earliest_observed_at = ev.observed_timestamp
            if incident.latest_observed_at is None or ev.observed_timestamp > incident.latest_observed_at:
                incident.latest_observed_at = ev.observed_timestamp

        ev.incident_id = incident.id
        inv.incident_id = incident.id

        # Record GraphRelationships for media similarity & claim mutations against prior incident events
        prior_events = db.scalars(
            select(Event)
            .options(selectinload(Event.media_assets), selectinload(Event.claims))
            .where(Event.incident_id == incident.id, Event.id != ev.id)
            .order_by(Event.observed_timestamp.asc())
        ).all()

        if prior_events:
            # Media lineage edges
            for pm in persisted_media:
                for pe in prior_events:
                    for om in pe.media_assets:
                        if pm.media_type in {"image", "video"} and om.media_type in {"image", "video"}:
                            comp = compare_media_lineage(
                                {
                                    "sha256": pm.sha256,
                                    "phash": pm.phash,
                                    "dhash": pm.dhash,
                                    "frame_hashes": pm.frame_hashes_json,
                                    "embedding": pm.embedding_json,
                                },
                                {
                                    "sha256": om.sha256,
                                    "phash": om.phash,
                                    "dhash": om.dhash,
                                    "frame_hashes": om.frame_hashes_json,
                                    "embedding": om.embedding_json,
                                },
                            )
                            if comp["combined_similarity"] >= 0.68:
                                db.add(
                                    GraphRelationship(
                                        incident_id=incident.id,
                                        source_node_id=f"media:{om.id}",
                                        source_node_type="Media",
                                        source_label=f"{om.media_type.upper()} ({om.sha256[:8]})",
                                        target_node_id=f"media:{pm.id}",
                                        target_node_type="Media",
                                        target_label=f"{pm.media_type.upper()} ({pm.sha256[:8]})",
                                        edge_type="SIMILAR_TO",
                                        weight=comp["combined_similarity"],
                                        provenance_json=comp,
                                    )
                                )

            # ClaimMutation against the immediate previous claim in the incident
            if persisted_claim is not None:
                prior_claims = [c for pe in prior_events for c in pe.claims]
                if prior_claims:
                    latest_prior = prior_claims[-1]
                    diff = compare_claims(
                        {
                            "subject": latest_prior.subject,
                            "action": latest_prior.action,
                            "location": latest_prior.location,
                            "claim_date": latest_prior.claim_date,
                            "claim_time": latest_prior.claim_time,
                            "quantity": latest_prior.quantity,
                            "event_label": latest_prior.event_label,
                            "source_attribution": latest_prior.source_attribution,
                            "embedding": latest_prior.embedding_json,
                        },
                        {
                            "subject": persisted_claim.subject,
                            "action": persisted_claim.action,
                            "location": persisted_claim.location,
                            "claim_date": persisted_claim.claim_date,
                            "claim_time": persisted_claim.claim_time,
                            "quantity": persisted_claim.quantity,
                            "event_label": persisted_claim.event_label,
                            "source_attribution": persisted_claim.source_attribution,
                            "embedding": persisted_claim.embedding_json,
                        },
                    )
                    if diff["changed_fields"]:
                        db.add(
                            ClaimMutation(
                                incident_id=incident.id,
                                source_claim_id=latest_prior.id,
                                target_claim_id=persisted_claim.id,
                                changed_fields_json=diff["changed_fields"],
                                unchanged_fields_json=diff["unchanged_fields"],
                                semantic_similarity=diff["semantic_similarity"],
                                mutation_severity=diff["mutation_severity"],
                                explanation=diff["explanation"],
                            )
                        )

        # Persist Evidences
        for evd in final_state.get("evidences", []):
            db.add(
                Evidence(
                    event_id=ev.id,
                    incident_id=incident.id,
                    tool_name=evd["tool_name"],
                    evidence_type=evd["evidence_type"],
                    finding=evd["finding"],
                    evidence_direction=evd["evidence_direction"],
                    reliability=evd.get("reliability"),
                    explanation=evd["explanation"],
                    validation_status="recorded",
                    provenance_json=evd.get("provenance_json", {}),
                )
            )

        # Persist InvestigationAction trace
        for trace in final_state.get("trace_logs", []):
            db.add(
                InvestigationAction(
                    investigation_id=inv.id,
                    step_index=trace["step_index"],
                    agent_name=trace["agent_name"],
                    tool_name=trace["tool_name"],
                    input_json=trace["input_json"],
                    output_json=trace["output_json"],
                    reason=trace["reason"],
                    duration_ms=trace["duration_ms"],
                    action_cost=trace["action_cost"],
                    evidence_generated_count=trace["evidence_generated_count"],
                    execution_status=trace["execution_status"],
                )
            )

        db.flush()

        # Recompute incident-level Verdict over all accumulated incident records
        all_inc_events = db.scalars(
            select(Event)
            .options(selectinload(Event.media_assets))
            .where(Event.incident_id == incident.id)
        ).all()
        all_inc_evidences = db.scalars(select(Evidence).where(Evidence.incident_id == incident.id)).all()
        all_inc_mutations = db.scalars(select(ClaimMutation).where(ClaimMutation.incident_id == incident.id)).all()

        verdict_data = synthesize_incident_verdict(
            [
                {
                    "id": str(e.id),
                    "feed_type": e.feed_type,
                    "caption_text": e.caption_text,
                    "metadata_json": e.metadata_json,
                    "media_assets": [
                        {
                            "media_type": m.media_type,
                            "forensic_signals_json": m.forensic_signals_json,
                        }
                        for m in e.media_assets
                    ],
                }
                for e in all_inc_events
            ],
            [
                {
                    "tool_name": x.tool_name,
                    "evidence_type": x.evidence_type,
                    "evidence_direction": x.evidence_direction,
                }
                for x in all_inc_evidences
            ],
            [
                {
                    "mutation_severity": m.mutation_severity,
                    "changed_fields_json": m.changed_fields_json,
                }
                for m in all_inc_mutations
            ],
        )

        verdict_row = Verdict(
            incident_id=incident.id,
            media_authenticity_label=verdict_data["media_authenticity_label"],
            claim_context_label=verdict_data["claim_context_label"],
            supporting_count=verdict_data["supporting_count"],
            contradicting_count=verdict_data["contradicting_count"],
            neutral_count=verdict_data["neutral_count"],
            uncertainty_score=verdict_data["uncertainty_score"],
            uncertainty_reasons_json=verdict_data["uncertainty_reasons"],
            priority_queue=verdict_data["priority_queue"],
            priority_score=verdict_data["priority_score"],
            priority_breakdown_json=verdict_data["priority_breakdown"],
            explanation=verdict_data["explanation"],
        )
        db.add(verdict_row)

        incident.review_queue = verdict_data["priority_queue"]
        incident.priority_score = verdict_data["priority_score"]
        incident.uncertainty_score = verdict_data["uncertainty_score"]

        inv.status = "completed"
        inv.total_steps = len(final_state.get("trace_logs", []))
        inv.total_cost = round(float(final_state.get("spent_cost", 0.0)), 3)
        inv.stopping_reason = final_state.get("stopping_reason") or "Completed investigation."
        inv.completed_at = utcnow()
        ev.processing_status = "completed"

        db.commit()
        db.refresh(inv)
        return inv
    except Exception as exc:
        inv.status = "failed"
        inv.error_message = str(exc)
        inv.completed_at = utcnow()
        ev.processing_status = "failed"
        db.commit()
        raise


def build_incident_graph_payload(db: Session, incident_id: uuid.UUID) -> Dict[str, Any]:
    """Assemble live NetworkX/ReactFlow graph payload for a persisted incident."""
    incident = db.get(Incident, incident_id)
    if incident is None:
        raise ValueError("Incident not found")

    events = db.scalars(
        select(Event)
        .options(selectinload(Event.media_assets), selectinload(Event.claims))
        .where(Event.incident_id == incident_id)
        .order_by(Event.observed_timestamp.asc())
    ).all()
    evidences = db.scalars(select(Evidence).where(Evidence.incident_id == incident_id)).all()
    mutations = db.scalars(select(ClaimMutation).where(ClaimMutation.incident_id == incident_id)).all()
    stored_rels = db.scalars(select(GraphRelationship).where(GraphRelationship.incident_id == incident_id)).all()

    return build_incident_networkx_graph(
        incident={
            "id": incident.id,
            "incident_code": incident.incident_code,
            "title": incident.title,
            "status": incident.status,
            "review_queue": incident.review_queue,
        },
        events=[
            {
                "id": e.id,
                "external_id": e.external_id,
                "feed_type": e.feed_type,
                "source_handle": e.source_handle,
                "observed_timestamp": e.observed_timestamp,
                "source_timestamp": e.source_timestamp,
                "is_synthetic": e.is_synthetic,
                "caption_text": e.caption_text,
                "media_assets": [
                    {
                        "id": m.id,
                        "media_type": m.media_type,
                        "sha256": m.sha256,
                        "phash": m.phash,
                        "forensic_signals_json": m.forensic_signals_json,
                    }
                    for m in e.media_assets
                ],
                "claims": [
                    {
                        "id": c.id,
                        "event_label": c.event_label,
                        "subject": c.subject,
                        "action": c.action,
                        "location": c.location,
                        "quantity": c.quantity,
                        "raw_text": c.raw_text,
                        "extraction_method": c.extraction_method,
                    }
                    for c in e.claims
                ],
            }
            for e in events
        ],
        evidences=[
            {
                "id": evd.id,
                "tool_name": evd.tool_name,
                "evidence_type": evd.evidence_type,
                "finding": evd.finding,
                "evidence_direction": evd.evidence_direction,
                "reliability": evd.reliability,
                "explanation": evd.explanation,
                "provenance_json": evd.provenance_json,
            }
            for evd in evidences
        ],
        mutations=[
            {
                "id": m.id,
                "source_claim_id": m.source_claim_id,
                "target_claim_id": m.target_claim_id,
                "mutation_severity": m.mutation_severity,
                "semantic_similarity": m.semantic_similarity,
                "changed_fields_json": m.changed_fields_json,
                "explanation": m.explanation,
            }
            for m in mutations
        ],
        stored_relationships=[
            {
                "source_node_id": r.source_node_id,
                "source_node_type": r.source_node_type,
                "source_label": r.source_label,
                "target_node_id": r.target_node_id,
                "target_node_type": r.target_node_type,
                "target_label": r.target_label,
                "edge_type": r.edge_type,
                "weight": r.weight,
                "provenance_json": r.provenance_json,
            }
            for r in stored_rels
        ],
    )
