"""Human-in-the-loop dual review queue and decision persistence endpoints."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.schemas.api_schemas import (
    IncidentOut,
    ReviewSubmissionRequest,
    ReviewerDecisionOut,
    VerdictOut,
)
from app.database.session import get_db
from app.models.entities import Incident, ReviewerDecision, Verdict

router = APIRouter(tags=["review"])


@router.get("/review-queue")
def get_review_queue(db: Session = Depends(get_db)):
    """Return incidents segmented into High Evidence Concern and High Uncertainty Concern queues."""
    incidents = db.scalars(
        select(Incident).order_by(Incident.priority_score.desc(), Incident.updated_at.desc())
    ).all()

    high_evidence = []
    high_uncertainty = []
    reviewed = []

    for inc in incidents:
        latest_verdict = db.scalar(
            select(Verdict).where(Verdict.incident_id == inc.id).order_by(Verdict.created_at.desc())
        )
        latest_review = db.scalar(
            select(ReviewerDecision)
            .where(ReviewerDecision.incident_id == inc.id)
            .order_by(ReviewerDecision.created_at.desc())
        )
        item = {
            "incident": IncidentOut.model_validate(inc).model_dump(),
            "verdict": VerdictOut.model_validate(latest_verdict).model_dump() if latest_verdict else None,
            "latest_review": ReviewerDecisionOut.model_validate(latest_review).model_dump() if latest_review else None,
            "uncertainty_reasons": (
                latest_verdict.uncertainty_reasons_json if latest_verdict else []
            ),
            "priority_breakdown": (
                latest_verdict.priority_breakdown_json if latest_verdict else {}
            ),
        }
        if latest_review is not None:
            reviewed.append(item)
        elif inc.review_queue == "high_evidence_concern":
            high_evidence.append(item)
        else:
            high_uncertainty.append(item)

    return {
        "high_evidence_concern": high_evidence,
        "high_uncertainty_concern": high_uncertainty,
        "reviewed": reviewed,
        "counts": {
            "high_evidence_concern": len(high_evidence),
            "high_uncertainty_concern": len(high_uncertainty),
            "total_pending": len(high_evidence) + len(high_uncertainty),
            "reviewed": len(reviewed),
        },
    }


@router.post("/review/{incident_id}", response_model=ReviewerDecisionOut)
def submit_review(
    incident_id: uuid.UUID,
    req: ReviewSubmissionRequest,
    db: Session = Depends(get_db),
):
    """Persist an investigator's review decision (accept, reject, or inconclusive)."""
    inc = db.get(Incident, incident_id)
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    decision = ReviewerDecision(
        incident_id=incident_id,
        decision=req.decision,
        reviewer_name=req.reviewer_name,
        notes=req.notes,
    )
    db.add(decision)
    inc.status = f"reviewed_{req.decision}"
    db.commit()
    db.refresh(decision)
    return decision
