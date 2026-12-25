"""Investigation trigger and LangGraph execution trace endpoints."""

from __future__ import annotations

import uuid
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.schemas.api_schemas import (
    InvestigationActionOut,
    InvestigationOut,
    InvestigationTraceOut,
)
from app.database.session import SessionLocal, get_db
from app.models.entities import Event, Investigation, InvestigationAction
from app.services.investigation_service import execute_investigation_for_event

router = APIRouter(tags=["investigations"])

ALLOWED_INVESTIGATION_MODES = {
    "adaptive_mosaic",
    "fixed_multimodal",
    "fixed_multiagent",
    "single_detector",
}


def _bg_investigate(event_id: uuid.UUID, investigation_id: uuid.UUID, mode: str) -> None:
    db = SessionLocal()
    try:
        execute_investigation_for_event(db, event_id, mode=mode, existing_investigation_id=investigation_id)
    finally:
        db.close()


@router.post("/events/{event_id}/investigate", response_model=InvestigationOut)
def trigger_investigation(
    event_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    mode: str = Query(default="adaptive_mosaic"),
    run_sync: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    """Trigger a LangGraph investigation for a specific event (background by default)."""
    if mode not in ALLOWED_INVESTIGATION_MODES:
        raise HTTPException(
            status_code=422,
            detail=f"Unsupported investigation mode '{mode}'. Allowed: {sorted(ALLOWED_INVESTIGATION_MODES)}",
        )
    ev = db.get(Event, event_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")

    if run_sync:
        return execute_investigation_for_event(db, event_id, mode=mode)

    inv = Investigation(event_id=ev.id, mode=mode, status="queued")
    db.add(inv)
    ev.processing_status = "queued"
    db.commit()
    db.refresh(inv)
    background_tasks.add_task(_bg_investigate, ev.id, inv.id, mode)
    return inv


@router.get("/investigations", response_model=List[InvestigationOut])
def list_investigations(
    status: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    stmt = select(Investigation).order_by(Investigation.started_at.desc()).limit(limit)
    if status:
        stmt = stmt.where(Investigation.status == status)
    return db.scalars(stmt).all()


@router.get("/investigations/{investigation_id}", response_model=InvestigationOut)
def get_investigation(investigation_id: uuid.UUID, db: Session = Depends(get_db)):
    inv = db.get(Investigation, investigation_id)
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")
    return inv


@router.get("/investigations/{investigation_id}/trace", response_model=InvestigationTraceOut)
def get_investigation_trace(investigation_id: uuid.UUID, db: Session = Depends(get_db)):
    inv = db.get(Investigation, investigation_id)
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")
    actions = db.scalars(
        select(InvestigationAction)
        .where(InvestigationAction.investigation_id == investigation_id)
        .order_by(InvestigationAction.step_index.asc())
    ).all()
    return InvestigationTraceOut(
        investigation=InvestigationOut.model_validate(inv),
        actions=[InvestigationActionOut.model_validate(a) for a in actions],
    )
