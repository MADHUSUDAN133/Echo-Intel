export interface Feed {
  id: string;
  name: string;
  feed_type: "social" | "messaging" | "video";
  adapter_name: string;
  is_active: boolean;
  is_synthetic: boolean;
  events_ingested: number;
  last_polled_at: string | null;
  config_json: Record<string, unknown>;
  created_at: string;
}

export interface MediaAsset {
  id: string;
  event_id: string;
  media_type: "image" | "video" | "audio";
  storage_path: string;
  sha256: string;
  phash: string | null;
  dhash: string | null;
  audio_fingerprint: string | null;
  width: number | null;
  height: number | null;
  duration_sec: number | null;
  frame_hashes_json: Array<Record<string, unknown>>;
  forensic_signals_json: Record<string, unknown>;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

export interface Claim {
  id: string;
  event_id: string;
  raw_text: string;
  subject: string | null;
  action: string | null;
  location: string | null;
  claim_date: string | null;
  claim_time: string | null;
  quantity: string | null;
  event_label: string | null;
  source_attribution: string | null;
  extraction_method: string;
  created_at: string;
}

export interface FeedEvent {
  id: string;
  external_id: string;
  feed_id: string;
  incident_id: string | null;
  feed_type: "social" | "messaging" | "video";
  content_type: string;
  source_handle: string;
  caption_text: string;
  language: string;
  source_timestamp: string | null;
  observed_timestamp: string;
  processing_status: string;
  priority: string;
  is_synthetic: boolean;
  scenario_id: string | null;
  ground_truth_label: string | null;
  metadata_json: Record<string, unknown>;
  created_at: string;
  media_assets?: MediaAsset[];
  claims?: Claim[];
}

export interface EvidenceItem {
  id: string;
  event_id: string;
  incident_id: string | null;
  tool_name: string;
  evidence_type: string;
  finding: string;
  evidence_direction: "SUPPORTS" | "CONTRADICTS" | "NEUTRAL" | "UNKNOWN";
  reliability: number | null;
  explanation: string;
  validation_status: string;
  provenance_json: Record<string, unknown>;
  created_at: string;
}

export interface ClaimMutation {
  id: string;
  incident_id: string;
  source_claim_id: string;
  target_claim_id: string;
  changed_fields_json: Record<string, { from: string | null; to: string | null }>;
  unchanged_fields_json: string[];
  semantic_similarity: number;
  mutation_severity: string;
  explanation: string;
  created_at: string;
}

export interface Verdict {
  id: string;
  incident_id: string;
  media_authenticity_label: string;
  claim_context_label: string;
  supporting_count: number;
  contradicting_count: number;
  neutral_count: number;
  uncertainty_score: number;
  uncertainty_reasons_json: string[];
  priority_queue: string;
  priority_score: number;
  priority_breakdown_json: Record<string, number>;
  explanation: string;
  created_at: string;
}

export interface ScenarioCatalogItem {
  scenario_id: string;
  scenario_family: string | null;
  ground_truth_label: string | null;
  event_count: number;
  feed_types: string[];
  content_types: string[];
  is_synthetic: boolean;
}

export interface ScenarioCatalogResponse {
  seed: number;
  synthetic: boolean;
  scenarios: ScenarioCatalogItem[];
}

export interface IncidentExportBundle {
  schema_version: string;
  exported_at_utc: string;
  provenance_notice: string;
  detail: IncidentDetail;
  timeline: IncidentTimeline;
  graph: IncidentGraph;
}

export interface ReviewerDecision {
  id: string;
  incident_id: string;
  decision: "accept" | "reject" | "inconclusive";
  reviewer_name: string;
  notes: string;
  created_at: string;
}

export interface Incident {
  id: string;
  incident_code: string;
  title: string;
  summary: string;
  scenario_family: string | null;
  is_synthetic: boolean;
  status: string;
  review_queue: string;
  priority_score: number;
  uncertainty_score: number;
  earliest_observed_at: string | null;
  latest_observed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Investigation {
  id: string;
  event_id: string;
  incident_id: string | null;
  mode: string;
  status: string;
  total_steps: number;
  total_cost: number;
  stopping_reason: string | null;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
}

export interface InvestigationAction {
  id: string;
  investigation_id: string;
  step_index: number;
  agent_name: string;
  tool_name: string;
  input_json: Record<string, unknown>;
  output_json: Record<string, unknown>;
  reason: string;
  duration_ms: number;
  action_cost: number;
  evidence_generated_count: number;
  execution_status: string;
  created_at: string;
}

export interface IncidentDetail {
  incident: Incident;
  events: FeedEvent[];
  mutations: ClaimMutation[];
  evidences: EvidenceItem[];
  verdict: Verdict | null;
  reviews: ReviewerDecision[];
  investigations: Investigation[];
}

export interface GraphNodeData {
  id: string;
  node_type: "Post" | "Media" | "Claim" | "Source" | "Evidence" | "Incident" | "Mutation" | string;
  label: string;
  data: Record<string, unknown>;
}

export interface GraphEdgeData {
  id: string;
  source: string;
  target: string;
  edge_type: string;
  weight: number;
  provenance: Record<string, unknown>;
}

export interface IncidentGraph {
  incident_id: string;
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
  graph_metrics: {
    node_count: number;
    edge_count: number;
    connected_components: number;
  };
}

export interface TimelineEntry {
  version_index: number;
  event_id: string;
  external_id: string;
  feed_type: string;
  content_type: string;
  source_handle: string;
  source_timestamp: string | null;
  observed_timestamp: string;
  caption_text: string;
  media_assets: MediaAsset[];
  claims: Claim[];
  mutations_from_previous: ClaimMutation[];
  evidence_summary: { supports: number; contradicts: number; neutral: number };
  is_earliest_observed: boolean;
  unresolved_links: string[];
}

export interface IncidentTimeline {
  incident_id: string;
  incident_title: string;
  is_synthetic: boolean;
  origin_disclaimer: string;
  entries: TimelineEntry[];
}

export interface SystemMetrics {
  total_feeds: number;
  total_events: number;
  total_incidents: number;
  total_evidences: number;
  total_mutations: number;
  total_reviews: number;
  active_investigations: number;
  completed_investigations: number;
  failed_investigations: number;
  pending_reviews: number;
  avg_investigation_latency_ms: number;
}

export interface SystemHealth {
  status: string;
  app_name: string;
  database: { status: string; dialect: string; error: string | null };
  compute: {
    torch_version: string | null;
    gpu_available: boolean;
    gpu_name: string | null;
    vram_total_mb: number | null;
    vram_allocated_mb: number | null;
    vram_headroom_mb?: number | null;
    active_device: string;
    max_gpu_concurrency: number;
    offline_mode: boolean;
    local_ml_enabled: boolean;
  };
  adapters: Array<{ adapter: string; feed_type: string; status: string; synthetic: boolean }>;
}

export interface ModelStatusItem {
  key: string;
  name: string;
  role: string;
  loaded: boolean;
  available: boolean;
  device: string;
  backend: string;
  error: string | null;
  vram_guard_mb: number;
}

export interface BenchmarkSystemResult {
  system: string;
  events_evaluated: number;
  precision: number;
  recall: number;
  f1: number;
  fpr: number;
  media_lineage_recall_at_k: number;
  incident_clustering_purity: number;
  claim_mutation_recall: number;
  mean_latency_ms: number;
  mean_tool_calls: number;
  mean_cost_per_event: number;
  mean_evidences_per_event: number;
  evidence_traceability_rate: number;
  brier_score: number | null;
  expected_calibration_error: number | null;
  calibration_note: string;
}

export interface BenchmarkReport {
  report_id: string;
  generated_at: string;
  is_synthetic: boolean;
  seed: number;
  split_info: Record<string, unknown>;
  comparisons: BenchmarkSystemResult[];
  ablation: Array<{ stage: string; metrics: BenchmarkSystemResult }>;
  methodology_note: string;
}
