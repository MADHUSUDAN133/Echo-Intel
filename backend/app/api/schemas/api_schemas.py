"""Pydantic v2 request and response schemas for ECHOINTEL REST & WebSocket APIs."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field


class ORMBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class MediaIngestItem(BaseModel):
    media_type: str = Field(..., pattern="^(image|video|audio)$")
    file_path: str
    metadata: Dict[str, Any] = Field(default_factory=dict)


class EventIngestRequest(BaseModel):
    external_id: str = Field(..., min_length=3, max_length=128)
    feed_name: str = Field(default="sim-social-feed")
    feed_type: str = Field(default="social", pattern="^(social|messaging|video)$")
    content_type: str = Field(default="mixed", pattern="^(text|image|video|audio|mixed)$")
    source_handle: str = Field(..., min_length=1, max_length=128)
    caption_text: str = Field(default="")
    language: str = Field(default="en", max_length=16)
    source_timestamp: Optional[datetime] = None
    observed_timestamp: Optional[datetime] = None
    priority: str = Field(default="normal")
    is_synthetic: bool = True
    scenario_id: Optional[str] = None
    ground_truth_label: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)
    media: List[MediaIngestItem] = Field(default_factory=list)
    auto_investigate: bool = True


class BatchIngestRequest(BaseModel):
    events: List[EventIngestRequest] = Field(..., min_length=1, max_length=100)


class SimulateScenarioRequest(BaseModel):
    seed: Optional[int] = None
    scenario_filter: Optional[str] = None
    auto_investigate: bool = True


class FeedOut(ORMBase):
    id: uuid.UUID
    name: str
    feed_type: str
    adapter_name: str
    is_active: bool
    is_synthetic: bool
    events_ingested: int
    last_polled_at: Optional[datetime]
    config_json: Dict[str, Any]
    created_at: datetime


class MediaAssetOut(ORMBase):
    id: uuid.UUID
    event_id: uuid.UUID
    media_type: str
    storage_path: str
    sha256: str
    phash: Optional[str]
    dhash: Optional[str]
    audio_fingerprint: Optional[str]
    width: Optional[int]
    height: Optional[int]
    duration_sec: Optional[float]
    frame_hashes_json: List[Dict[str, Any]]
    forensic_signals_json: Dict[str, Any]
    metadata_json: Dict[str, Any]
    created_at: datetime


class ClaimOut(ORMBase):
    id: uuid.UUID
    event_id: uuid.UUID
    raw_text: str
    subject: Optional[str]
    action: Optional[str]
    location: Optional[str]
    claim_date: Optional[str]
    claim_time: Optional[str]
    quantity: Optional[str]
    event_label: Optional[str]
    source_attribution: Optional[str]
    extraction_method: str
    created_at: datetime


class EventOut(ORMBase):
    id: uuid.UUID
    external_id: str
    feed_id: uuid.UUID
    incident_id: Optional[uuid.UUID]
    feed_type: str
    content_type: str
    source_handle: str
    caption_text: str
    language: str
    source_timestamp: Optional[datetime]
    observed_timestamp: datetime
    processing_status: str
    priority: str
    is_synthetic: bool
    scenario_id: Optional[str]
    ground_truth_label: Optional[str]
    metadata_json: Dict[str, Any]
    created_at: datetime


class EventDetailOut(EventOut):
    media_assets: List[MediaAssetOut] = Field(default_factory=list)
    claims: List[ClaimOut] = Field(default_factory=list)


class EvidenceOut(ORMBase):
    id: uuid.UUID
    event_id: uuid.UUID
    incident_id: Optional[uuid.UUID]
    tool_name: str
    evidence_type: str
    finding: str
    evidence_direction: str
    reliability: Optional[float]
    explanation: str
    validation_status: str
    provenance_json: Dict[str, Any]
    created_at: datetime


class InvestigationActionOut(ORMBase):
    id: uuid.UUID
    investigation_id: uuid.UUID
    step_index: int
    agent_name: str
    tool_name: str
    input_json: Dict[str, Any]
    output_json: Dict[str, Any]
    reason: str
    duration_ms: float
    action_cost: float
    evidence_generated_count: int
    execution_status: str
    created_at: datetime


class InvestigationOut(ORMBase):
    id: uuid.UUID
    event_id: uuid.UUID
    incident_id: Optional[uuid.UUID]
    mode: str
    status: str
    total_steps: int
    total_cost: float
    stopping_reason: Optional[str]
    error_message: Optional[str]
    started_at: datetime
    completed_at: Optional[datetime]


class InvestigationTraceOut(BaseModel):
    investigation: InvestigationOut
    actions: List[InvestigationActionOut]


class ClaimMutationOut(ORMBase):
    id: uuid.UUID
    incident_id: uuid.UUID
    source_claim_id: uuid.UUID
    target_claim_id: uuid.UUID
    changed_fields_json: Dict[str, Any]
    unchanged_fields_json: List[str]
    semantic_similarity: float
    mutation_severity: str
    explanation: str
    created_at: datetime


class VerdictOut(ORMBase):
    id: uuid.UUID
    incident_id: uuid.UUID
    media_authenticity_label: str
    claim_context_label: str
    supporting_count: int
    contradicting_count: int
    neutral_count: int
    uncertainty_score: float
    uncertainty_reasons_json: List[str]
    priority_queue: str
    priority_score: float
    priority_breakdown_json: Dict[str, Any]
    explanation: str
    created_at: datetime


class ReviewerDecisionOut(ORMBase):
    id: uuid.UUID
    incident_id: uuid.UUID
    decision: str
    reviewer_name: str
    notes: str
    created_at: datetime


class ReviewSubmissionRequest(BaseModel):
    decision: str = Field(..., pattern="^(accept|reject|inconclusive)$")
    reviewer_name: str = Field(default="lead-investigator", min_length=1, max_length=120)
    notes: str = Field(default="", max_length=2000)


class IncidentOut(ORMBase):
    id: uuid.UUID
    incident_code: str
    title: str
    summary: str
    scenario_family: Optional[str]
    is_synthetic: bool
    status: str
    review_queue: str
    priority_score: float
    uncertainty_score: float
    earliest_observed_at: Optional[datetime]
    latest_observed_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime


class IncidentDetailOut(BaseModel):
    incident: IncidentOut
    events: List[EventDetailOut]
    mutations: List[ClaimMutationOut]
    evidences: List[EvidenceOut]
    verdict: Optional[VerdictOut]
    reviews: List[ReviewerDecisionOut]
    investigations: List[InvestigationOut]


class GraphNodeOut(BaseModel):
    id: str
    node_type: str
    label: str
    data: Dict[str, Any] = Field(default_factory=dict)


class GraphEdgeOut(BaseModel):
    id: str
    source: str
    target: str
    edge_type: str
    weight: float
    provenance: Dict[str, Any] = Field(default_factory=dict)


class IncidentGraphOut(BaseModel):
    incident_id: uuid.UUID
    nodes: List[GraphNodeOut]
    edges: List[GraphEdgeOut]
    graph_metrics: Dict[str, Any] = Field(default_factory=dict)


class TimelineEntryOut(BaseModel):
    version_index: int
    event_id: uuid.UUID
    external_id: str
    feed_type: str
    content_type: str
    source_handle: str
    source_timestamp: Optional[datetime]
    observed_timestamp: datetime
    caption_text: str
    media_assets: List[MediaAssetOut]
    claims: List[ClaimOut]
    mutations_from_previous: List[ClaimMutationOut]
    evidence_summary: Dict[str, int]
    is_earliest_observed: bool
    unresolved_links: List[str]


class IncidentTimelineOut(BaseModel):
    incident_id: uuid.UUID
    incident_title: str
    is_synthetic: bool
    origin_disclaimer: str
    entries: List[TimelineEntryOut]


class BenchmarkRunRequest(BaseModel):
    seed: int = 202701
    include_ablation: bool = True
    save_report: bool = True
