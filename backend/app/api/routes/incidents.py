"""Incident inspection, MOSAIC graph, Disinformation Time Machine, evidence, and verdict endpoints."""

from __future__ import annotations

import uuid
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.schemas.api_schemas import (
    ClaimMutationOut,
    ClaimOut,
    EventDetailOut,
    EvidenceOut,
    IncidentDetailOut,
    IncidentGraphOut,
    IncidentOut,
    IncidentTimelineOut,
    InvestigationOut,
    MediaAssetOut,
    ReviewerDecisionOut,
    TimelineEntryOut,
    VerdictOut,
)
from app.database.session import get_db
from app.models.entities import (
    ClaimMutation,
    Event,
    Evidence,
    Incident,
    Investigation,
    ReviewerDecision,
    Verdict,
)
from app.services.investigation_service import build_incident_graph_payload

router = APIRouter(tags=["incidents"])


@router.get("/incidents", response_model=List[IncidentOut])
def list_incidents(db: Session = Depends(get_db)):
    return db.scalars(
        select(Incident).order_by(Incident.priority_score.desc(), Incident.updated_at.desc())
    ).all()


@router.get("/incidents/{incident_id}", response_model=IncidentDetailOut)
def get_incident(incident_id: uuid.UUID, db: Session = Depends(get_db)):
    inc = db.get(Incident, incident_id)
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    events = db.scalars(
        select(Event)
        .options(selectinload(Event.media_assets), selectinload(Event.claims))
        .where(Event.incident_id == incident_id)
        .order_by(Event.observed_timestamp.asc())
    ).all()
    mutations = db.scalars(
        select(ClaimMutation)
        .where(ClaimMutation.incident_id == incident_id)
        .order_by(ClaimMutation.created_at.asc())
    ).all()
    evidences = db.scalars(
        select(Evidence).where(Evidence.incident_id == incident_id).order_by(Evidence.created_at.asc())
    ).all()
    verdict = db.scalar(
        select(Verdict).where(Verdict.incident_id == incident_id).order_by(Verdict.created_at.desc())
    )
    reviews = db.scalars(
        select(ReviewerDecision)
        .where(ReviewerDecision.incident_id == incident_id)
        .order_by(ReviewerDecision.created_at.desc())
    ).all()
    investigations = db.scalars(
        select(Investigation)
        .where(Investigation.incident_id == incident_id)
        .order_by(Investigation.started_at.desc())
    ).all()

    return IncidentDetailOut(
        incident=IncidentOut.model_validate(inc),
        events=[EventDetailOut.model_validate(e) for e in events],
        mutations=[ClaimMutationOut.model_validate(m) for m in mutations],
        evidences=[EvidenceOut.model_validate(x) for x in evidences],
        verdict=VerdictOut.model_validate(verdict) if verdict else None,
        reviews=[ReviewerDecisionOut.model_validate(r) for r in reviews],
        investigations=[InvestigationOut.model_validate(i) for i in investigations],
    )


@router.get("/incidents/{incident_id}/graph", response_model=IncidentGraphOut)
def get_incident_graph(incident_id: uuid.UUID, db: Session = Depends(get_db)):
    try:
        payload = build_incident_graph_payload(db, incident_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Incident not found")
    return IncidentGraphOut(incident_id=incident_id, **payload)


@router.get("/incidents/{incident_id}/timeline", response_model=IncidentTimelineOut)
def get_incident_timeline(incident_id: uuid.UUID, db: Session = Depends(get_db)):
    inc = db.get(Incident, incident_id)
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    events = db.scalars(
        select(Event)
        .options(selectinload(Event.media_assets), selectinload(Event.claims))
        .where(Event.incident_id == incident_id)
        .order_by(Event.observed_timestamp.asc())
    ).all()
    mutations = db.scalars(select(ClaimMutation).where(ClaimMutation.incident_id == incident_id)).all()
    evidences = db.scalars(select(Evidence).where(Evidence.incident_id == incident_id)).all()

    entries: List[TimelineEntryOut] = []
    for idx, ev in enumerate(events):
        ev_claim_ids = {c.id for c in ev.claims}
        muts_for_ev = [ClaimMutationOut.model_validate(m) for m in mutations if m.target_claim_id in ev_claim_ids]
        ev_evidences = [x for x in evidences if x.event_id == ev.id]
        ev_summary = {
            "supports": sum(1 for x in ev_evidences if x.evidence_direction == "SUPPORTS"),
            "contradicts": sum(1 for x in ev_evidences if x.evidence_direction == "CONTRADICTS"),
            "neutral": sum(1 for x in ev_evidences if x.evidence_direction in {"NEUTRAL", "UNKNOWN"}),
        }
        unresolved: List[str] = []
        if ev.source_timestamp is None:
            unresolved.append("Source timestamp unavailable; only observed ingestion timestamp is verified.")
        if not ev.media_assets and ev.content_type != "text":
            unresolved.append("Media binary unavailable for perceptual comparison.")

        entries.append(
            TimelineEntryOut(
                version_index=idx + 1,
                event_id=ev.id,
                external_id=ev.external_id,
                feed_type=ev.feed_type,
                content_type=ev.content_type,
                source_handle=ev.source_handle,
                source_timestamp=ev.source_timestamp,
                observed_timestamp=ev.observed_timestamp,
                caption_text=ev.caption_text,
                media_assets=[MediaAssetOut.model_validate(m) for m in ev.media_assets],
                claims=[ClaimOut.model_validate(c) for c in ev.claims],
                mutations_from_previous=muts_for_ev,
                evidence_summary=ev_summary,
                is_earliest_observed=(idx == 0),
                unresolved_links=unresolved,
            )
        )

    return IncidentTimelineOut(
        incident_id=inc.id,
        incident_title=inc.title,
        is_synthetic=inc.is_synthetic,
        origin_disclaimer=(
            "Chronology reflects observed feed timestamps; earliest observed asset is not claimed to be the real-world origin."
        ),
        entries=entries,
    )


@router.get("/incidents/{incident_id}/evidence", response_model=List[EvidenceOut])
def get_incident_evidence(incident_id: uuid.UUID, db: Session = Depends(get_db)):
    inc = db.get(Incident, incident_id)
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")
    return db.scalars(
        select(Evidence).where(Evidence.incident_id == incident_id).order_by(Evidence.created_at.asc())
    ).all()


@router.get("/incidents/{incident_id}/verdict", response_model=VerdictOut)
def get_incident_verdict(incident_id: uuid.UUID, db: Session = Depends(get_db)):
    verdict = db.scalar(
        select(Verdict).where(Verdict.incident_id == incident_id).order_by(Verdict.created_at.desc())
    )
    if not verdict:
        raise HTTPException(status_code=404, detail="Verdict not found for incident")
    return verdict


@router.get("/incidents/{incident_id}/export")
def export_incident_dossier(incident_id: uuid.UUID, db: Session = Depends(get_db)):
    """Export an auditable JSON dossier bundle containing provenance, timeline, graph, verdicts, and reviews."""
    from datetime import datetime, timezone

    detail = get_incident(incident_id, db)
    graph = get_incident_graph(incident_id, db)
    timeline = get_incident_timeline(incident_id, db)
    return {
        "schema_version": "echointel.dossier.v1",
        "exported_at_utc": datetime.now(timezone.utc).isoformat(),
        "provenance_notice": (
            "Findings distinguish media authenticity from claim/context assessment; "
            "earliest observed asset does not claim real-world origin."
        ),
        "detail": detail.model_dump(mode="json"),
        "timeline": timeline.model_dump(mode="json"),
        "graph": graph.model_dump(mode="json"),
    }
