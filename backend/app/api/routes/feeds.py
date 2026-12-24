"""Feed ingestion, simulation, and event query endpoints."""

from __future__ import annotations

import uuid
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.schemas.api_schemas import (
    BatchIngestRequest,
    EventDetailOut,
    EventIngestRequest,
    EventOut,
    FeedOut,
    SimulateScenarioRequest,
)
from app.database.session import SessionLocal, get_db
from app.models.entities import Event, Feed
from app.services.investigation_service import (
    execute_investigation_for_event,
    ingest_event_record,
)
from app.services.ws_manager import ws_manager
from simulator.generator import generate_scenario_events

router = APIRouter(tags=["feeds"])


def _run_background_investigation(event_id: uuid.UUID) -> None:
    db = SessionLocal()
    try:
        inv = execute_investigation_for_event(db, event_id)
        try:
            import anyio

            anyio.from_thread.run(
                ws_manager.broadcast,
                {
                    "type": "investigation_completed",
                    "event_id": str(event_id),
                    "investigation_id": str(inv.id),
                    "incident_id": str(inv.incident_id) if inv.incident_id else None,
                    "status": inv.status,
                },
            )
        except Exception:
            pass
    finally:
        db.close()


@router.post("/feeds/ingest")
def ingest_feeds(
    payload: EventIngestRequest | BatchIngestRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    """Ingest one or a batch of normalized events and queue background investigations."""
    items = payload.events if isinstance(payload, BatchIngestRequest) else [payload]
    results = []
    for item in items:
        ev, created = ingest_event_record(db, item)
        if created and item.auto_investigate:
            background_tasks.add_task(_run_background_investigation, ev.id)
        results.append(
            {
                "event_id": str(ev.id),
                "external_id": ev.external_id,
                "created": created,
                "processing_status": ev.processing_status,
            }
        )
    return {"ingested_count": len(results), "events": results}


@router.post("/feeds/simulate")
def simulate_synthetic_scenarios(
    req: SimulateScenarioRequest,
    db: Session = Depends(get_db),
):
    """Generate and ingest deterministic synthetic scenarios; optionally run investigations synchronously in order."""
    norm_events = generate_scenario_events(seed=req.seed, scenario_filter=req.scenario_filter)
    ingested_ids: List[uuid.UUID] = []
    created_count = 0
    investigated_count = 0

    for item in norm_events:
        ingest_req = EventIngestRequest(
            external_id=item.external_id,
            feed_name=item.feed_name,
            feed_type=item.feed_type,
            content_type=item.content_type,
            source_handle=item.source_handle,
            caption_text=item.caption_text,
            language=item.language,
            source_timestamp=item.source_timestamp,
            observed_timestamp=item.observed_timestamp,
            priority=item.priority,
            is_synthetic=item.is_synthetic,
            scenario_id=item.scenario_id,
            ground_truth_label=item.ground_truth_label,
            metadata=item.metadata,
            media=[{"media_type": m.media_type, "file_path": m.file_path, "metadata": m.metadata} for m in item.media],
            auto_investigate=req.auto_investigate,
        )
        ev, created = ingest_event_record(db, ingest_req)
        ingested_ids.append(ev.id)
        if created:
            created_count += 1
        if req.auto_investigate and ev.processing_status in {"queued", "ingested"}:
            execute_investigation_for_event(db, ev.id)
            investigated_count += 1

    return {
        "synthetic": True,
        "seed": req.seed or 202701,
        "total_events": len(norm_events),
        "created_count": created_count,
        "investigated_count": investigated_count,
        "event_ids": [str(eid) for eid in ingested_ids],
    }


@router.get("/feeds", response_model=List[FeedOut])
def list_feeds(db: Session = Depends(get_db)):
    return db.scalars(select(Feed).order_by(Feed.created_at.asc())).all()


@router.get("/feeds/status")
def feeds_status(db: Session = Depends(get_db)):
    feeds = db.scalars(select(Feed).order_by(Feed.created_at.asc())).all()
    return {
        "monitoring_active": True,
        "total_feeds": len(feeds),
        "total_events_ingested": sum(f.events_ingested for f in feeds),
        "feeds": [FeedOut.model_validate(f).model_dump() for f in feeds],
    }


@router.get("/feeds/scenarios")
def list_synthetic_scenarios(seed: int = Query(default=202701)):
    """List deterministic synthetic scenario families available for reproducible ingestion."""
    events = generate_scenario_events(seed=seed)
    grouped: dict[str, dict] = {}
    for ev in events:
        sid = ev.scenario_id or "UNGROUPED"
        entry = grouped.setdefault(
            sid,
            {
                "scenario_id": sid,
                "scenario_family": ev.metadata.get("scenario_family"),
                "ground_truth_label": ev.ground_truth_label,
                "event_count": 0,
                "feed_types": set(),
                "content_types": set(),
                "is_synthetic": ev.is_synthetic,
            },
        )
        entry["event_count"] += 1
        entry["feed_types"].add(ev.feed_type)
        entry["content_types"].add(ev.content_type)

    return {
        "seed": seed,
        "synthetic": True,
        "scenarios": [
            {
                **{k: v for k, v in item.items() if k not in {"feed_types", "content_types"}},
                "feed_types": sorted(item["feed_types"]),
                "content_types": sorted(item["content_types"]),
            }
            for item in grouped.values()
        ],
    }


@router.get("/events", response_model=List[EventOut])
def list_events(
    feed_type: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    stmt = select(Event).order_by(Event.observed_timestamp.desc()).limit(limit)
    if feed_type:
        stmt = stmt.where(Event.feed_type == feed_type)
    if status:
        stmt = stmt.where(Event.processing_status == status)
    return db.scalars(stmt).all()


@router.get("/events/{event_id}", response_model=EventDetailOut)
def get_event(event_id: uuid.UUID, db: Session = Depends(get_db)):
    ev = db.scalar(
        select(Event)
        .options(selectinload(Event.media_assets), selectinload(Event.claims))
        .where(Event.id == event_id)
    )
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")
    return ev
