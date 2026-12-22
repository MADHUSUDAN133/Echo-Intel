"""Relational database models for ECHOINTEL investigation and provenance."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Feed(Base):
    """Configured simulated or sandbox feed adapter source."""

    __tablename__ = "feeds"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    feed_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)  # social | messaging | video
    adapter_name: Mapped[str] = mapped_column(String(64), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    events_ingested: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    last_polled_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    config_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    events: Mapped[List["Event"]] = relationship(back_populates="feed", cascade="all, delete-orphan")


class Incident(Base):
    """Reconstructed candidate disinformation or verification incident."""

    __tablename__ = "incidents"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    incident_code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    scenario_family: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    status: Mapped[str] = mapped_column(String(32), default="open", nullable=False, index=True)
    review_queue: Mapped[str] = mapped_column(String(48), default="unassigned", nullable=False, index=True)
    priority_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    uncertainty_score: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)

    earliest_observed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    latest_observed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    events: Mapped[List["Event"]] = relationship(back_populates="incident")
    evidences: Mapped[List["Evidence"]] = relationship(back_populates="incident")
    verdicts: Mapped[List["Verdict"]] = relationship(back_populates="incident", cascade="all, delete-orphan")
    reviews: Mapped[List["ReviewerDecision"]] = relationship(
        back_populates="incident", cascade="all, delete-orphan"
    )
    relationships: Mapped[List["GraphRelationship"]] = relationship(
        back_populates="incident", cascade="all, delete-orphan"
    )


class Event(Base):
    """Normalized ingested content observation from a feed."""

    __tablename__ = "events"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    external_id: Mapped[str] = mapped_column(String(128), unique=True, nullable=False, index=True)
    feed_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("feeds.id"), nullable=False, index=True)
    incident_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid, ForeignKey("incidents.id"), nullable=True, index=True
    )

    feed_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    content_type: Mapped[str] = mapped_column(String(32), nullable=False)  # text | image | video | audio | mixed
    source_handle: Mapped[str] = mapped_column(String(128), nullable=False)
    caption_text: Mapped[str] = mapped_column(Text, default="", nullable=False)
    language: Mapped[str] = mapped_column(String(16), default="en", nullable=False)

    source_timestamp: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    observed_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    processing_status: Mapped[str] = mapped_column(String(32), default="pending", nullable=False, index=True)
    priority: Mapped[str] = mapped_column(String(24), default="normal", nullable=False)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    scenario_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    ground_truth_label: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    metadata_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    feed: Mapped["Feed"] = relationship(back_populates="events")
    incident: Mapped[Optional["Incident"]] = relationship(back_populates="events")
    media_assets: Mapped[List["MediaAsset"]] = relationship(back_populates="event", cascade="all, delete-orphan")
    claims: Mapped[List["Claim"]] = relationship(back_populates="event", cascade="all, delete-orphan")
    investigations: Mapped[List["Investigation"]] = relationship(
        back_populates="event", cascade="all, delete-orphan"
    )

    __table_args__ = (
        Index("ix_events_observed_ts", "observed_timestamp"),
    )


class MediaAsset(Base):
    """Media binary reference with forensic hashes and embeddings."""

    __tablename__ = "media_assets"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    event_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("events.id"), nullable=False, index=True)
    media_type: Mapped[str] = mapped_column(String(24), nullable=False)  # image | video | audio
    storage_path: Mapped[str] = mapped_column(String(512), nullable=False)
    sha256: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    phash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    dhash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    audio_fingerprint: Mapped[Optional[str]] = mapped_column(String(128), nullable=True, index=True)

    width: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    height: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    duration_sec: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    frame_hashes_json: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    embedding_json: Mapped[List[float]] = mapped_column(JSON, default=list, nullable=False)
    forensic_signals_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    metadata_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    event: Mapped["Event"] = relationship(back_populates="media_assets")


class Claim(Base):
    """Structured narrative claim extracted from post text or audio transcript."""

    __tablename__ = "claims"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    event_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("events.id"), nullable=False, index=True)
    raw_text: Mapped[str] = mapped_column(Text, nullable=False)

    subject: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    action: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    location: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    claim_date: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    claim_time: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    quantity: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    event_label: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    source_attribution: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    embedding_json: Mapped[List[float]] = mapped_column(JSON, default=list, nullable=False)
    extraction_method: Mapped[str] = mapped_column(String(64), default="structured-nlp", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    event: Mapped["Event"] = relationship(back_populates="claims")


class ClaimMutation(Base):
    """Field-level semantic difference recorded between two related claims."""

    __tablename__ = "claim_mutations"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    incident_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("incidents.id"), nullable=False, index=True)
    source_claim_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("claims.id"), nullable=False)
    target_claim_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("claims.id"), nullable=False)

    changed_fields_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    unchanged_fields_json: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    semantic_similarity: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    mutation_severity: Mapped[str] = mapped_column(String(24), default="moderate", nullable=False)
    explanation: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class Evidence(Base):
    """Auditable forensic or contextual evidence item."""

    __tablename__ = "evidences"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    event_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("events.id"), nullable=False, index=True)
    incident_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid, ForeignKey("incidents.id"), nullable=True, index=True
    )

    tool_name: Mapped[str] = mapped_column(String(64), nullable=False)
    evidence_type: Mapped[str] = mapped_column(String(64), nullable=False)
    finding: Mapped[str] = mapped_column(Text, nullable=False)
    evidence_direction: Mapped[str] = mapped_column(String(24), nullable=False)  # SUPPORTS | CONTRADICTS | NEUTRAL | UNKNOWN
    reliability: Mapped[Optional[float]] = mapped_column(Float, nullable=True)  # Null when uncalibrated
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    validation_status: Mapped[str] = mapped_column(String(32), default="recorded", nullable=False)
    provenance_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    incident: Mapped[Optional["Incident"]] = relationship(back_populates="evidences")


class Investigation(Base):
    """LangGraph investigation run triggered for an event."""

    __tablename__ = "investigations"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    event_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("events.id"), nullable=False, index=True)
    incident_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid, ForeignKey("incidents.id"), nullable=True, index=True
    )

    mode: Mapped[str] = mapped_column(String(48), default="adaptive_mosaic", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="queued", nullable=False, index=True)
    total_steps: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_cost: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    stopping_reason: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    event: Mapped["Event"] = relationship(back_populates="investigations")
    actions: Mapped[List["InvestigationAction"]] = relationship(
        back_populates="investigation", cascade="all, delete-orphan"
    )


class InvestigationAction(Base):
    """Single traceable LangGraph node / tool execution step."""

    __tablename__ = "investigation_actions"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    investigation_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("investigations.id"), nullable=False, index=True
    )
    step_index: Mapped[int] = mapped_column(Integer, nullable=False)
    agent_name: Mapped[str] = mapped_column(String(64), nullable=False)
    tool_name: Mapped[str] = mapped_column(String(64), nullable=False)

    input_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    output_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    duration_ms: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    action_cost: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    evidence_generated_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    execution_status: Mapped[str] = mapped_column(String(24), default="completed", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    investigation: Mapped["Investigation"] = relationship(back_populates="actions")


class GraphRelationship(Base):
    """Typed edge in the MOSAIC NetworkX / React Flow evidence graph."""

    __tablename__ = "graph_relationships"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    incident_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("incidents.id"), nullable=False, index=True)
    source_node_id: Mapped[str] = mapped_column(String(128), nullable=False)
    source_node_type: Mapped[str] = mapped_column(String(32), nullable=False)
    source_label: Mapped[str] = mapped_column(String(255), nullable=False)

    target_node_id: Mapped[str] = mapped_column(String(128), nullable=False)
    target_node_type: Mapped[str] = mapped_column(String(32), nullable=False)
    target_label: Mapped[str] = mapped_column(String(255), nullable=False)

    edge_type: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    weight: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    provenance_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    incident: Mapped["Incident"] = relationship(back_populates="relationships")


class Verdict(Base):
    """Dual-dimension evidence-backed verdict for an incident."""

    __tablename__ = "verdicts"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    incident_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("incidents.id"), nullable=False, index=True)

    media_authenticity_label: Mapped[str] = mapped_column(String(64), nullable=False)
    claim_context_label: Mapped[str] = mapped_column(String(64), nullable=False)

    supporting_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    contradicting_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    neutral_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    uncertainty_score: Mapped[float] = mapped_column(Float, default=0.5, nullable=False)
    uncertainty_reasons_json: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)

    priority_queue: Mapped[str] = mapped_column(String(48), nullable=False)
    priority_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    priority_breakdown_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    incident: Mapped["Incident"] = relationship(back_populates="verdicts")


class ReviewerDecision(Base):
    """Human-in-the-loop review action recorded by an investigator."""

    __tablename__ = "reviewer_decisions"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    incident_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("incidents.id"), nullable=False, index=True)
    decision: Mapped[str] = mapped_column(String(32), nullable=False)  # accept | reject | inconclusive
    reviewer_name: Mapped[str] = mapped_column(String(120), default="investigator", nullable=False)
    notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    incident: Mapped["Incident"] = relationship(back_populates="reviews")
