"""System health, model status, database metrics, and live WebSocket endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.hardware import hardware_manager
from app.database.session import get_db
from app.ingestion.adapters.base import (
    OrganizerSandboxAdapter,
    SimulatedMessagingAdapter,
    SimulatedSocialAdapter,
    SimulatedVideoAdapter,
)
from app.models.entities import (
    ClaimMutation,
    Event,
    Evidence,
    Feed,
    Incident,
    Investigation,
    ReviewerDecision,
)
from app.services.ws_manager import ws_manager

router = APIRouter(tags=["system"])


@router.get("/health")
def system_health(db: Session = Depends(get_db)):
    """Check database connectivity, feed adapters, and compute device profile."""
    db_ok = True
    db_error = None
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        db_ok = False
        db_error = str(exc)

    adapters = [
        SimulatedSocialAdapter().health_check(),
        SimulatedMessagingAdapter().health_check(),
        SimulatedVideoAdapter().health_check(),
        OrganizerSandboxAdapter().health_check(),
    ]

    return {
        "status": "healthy" if db_ok else "degraded",
        "app_name": settings.app_name,
        "database": {
            "status": "connected" if db_ok else "error",
            "dialect": db.bind.dialect.name if db.bind else "unknown",
            "error": db_error,
        },
        "compute": hardware_manager.get_compute_profile(),
        "adapters": adapters,
        "live_ws_connections": ws_manager.active_connection_count,
    }


@router.get("/models/status")
def models_status():
    """Return lazy-loaded status and VRAM safeguards for local ML/forensic components."""
    return {
        "compute": hardware_manager.get_compute_profile(),
        "models": hardware_manager.list_model_statuses(),
    }


@router.get("/metrics")
def system_metrics(db: Session = Depends(get_db)):
    """Return real database-backed operational counts and investigation latency."""
    total_feeds = db.scalar(select(func.count(Feed.id))) or 0
    total_events = db.scalar(select(func.count(Event.id))) or 0
    total_incidents = db.scalar(select(func.count(Incident.id))) or 0
    total_evidences = db.scalar(select(func.count(Evidence.id))) or 0
    total_mutations = db.scalar(select(func.count(ClaimMutation.id))) or 0
    total_reviews = db.scalar(select(func.count(ReviewerDecision.id))) or 0

    active_investigations = (
        db.scalar(select(func.count(Investigation.id)).where(Investigation.status.in_(["queued", "running"]))) or 0
    )
    failed_investigations = (
        db.scalar(select(func.count(Investigation.id)).where(Investigation.status == "failed")) or 0
    )
    completed_investigations = (
        db.scalar(select(func.count(Investigation.id)).where(Investigation.status == "completed")) or 0
    )

    pending_reviews = (
        db.scalar(
            select(func.count(Incident.id)).where(
                Incident.review_queue.in_(["high_evidence_concern", "high_uncertainty_concern"]),
                ~Incident.status.like("reviewed_%"),
            )
        )
        or 0
    )

    recent_invs = db.scalars(
        select(Investigation)
        .where(Investigation.completed_at.is_not(None))
        .order_by(Investigation.completed_at.desc())
        .limit(25)
    ).all()
    latencies_ms = [
        max(0.0, (i.completed_at - i.started_at).total_seconds() * 1000.0)
        for i in recent_invs
        if i.completed_at and i.started_at
    ]
    avg_latency_ms = round(sum(latencies_ms) / len(latencies_ms), 2) if latencies_ms else 0.0

    return {
        "total_feeds": total_feeds,
        "total_events": total_events,
        "total_incidents": total_incidents,
        "total_evidences": total_evidences,
        "total_mutations": total_mutations,
        "total_reviews": total_reviews,
        "active_investigations": active_investigations,
        "completed_investigations": completed_investigations,
        "failed_investigations": failed_investigations,
        "pending_reviews": pending_reviews,
        "avg_investigation_latency_ms": avg_latency_ms,
        "live_ws_connections": ws_manager.active_connection_count,
    }


@router.websocket("/ws/live")
async def live_intelligence_ws(websocket: WebSocket):
    """WebSocket stream for Live Intelligence updates."""
    await ws_manager.connect(websocket)
    await websocket.send_json({"type": "connected", "channel": "live_intelligence"})
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        await ws_manager.disconnect(websocket)
