import type {
  BenchmarkReport,
  EvidenceItem,
  Feed,
  FeedEvent,
  Incident,
  IncidentDetail,
  IncidentExportBundle,
  IncidentGraph,
  IncidentTimeline,
  Investigation,
  InvestigationAction,
  ModelStatusItem,
  ReviewerDecision,
  ScenarioCatalogResponse,
  SystemHealth,
  SystemMetrics,
  Verdict,
} from "@/types/echointel";

const API_BASE = "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => res.statusText);
    throw new Error(`API ${res.status}: ${detail}`);
  }
  return res.json() as Promise<T>;
}

export const echoApi = {
  getHealth: () => request<SystemHealth>("/health"),
  getModelsStatus: () =>
    request<{ compute: SystemHealth["compute"]; models: ModelStatusItem[] }>("/models/status"),
  getMetrics: () => request<SystemMetrics>("/metrics"),

  getFeeds: () => request<Feed[]>("/feeds"),
  getScenarios: (seed = 202701) => request<ScenarioCatalogResponse>(`/feeds/scenarios?seed=${seed}`),
  getFeedsStatus: () =>
    request<{ monitoring_active: boolean; total_feeds: number; total_events_ingested: number; feeds: Feed[] }>(
      "/feeds/status"
    ),
  simulateScenarios: (seed = 202701, autoInvestigate = true) =>
    request<{
      synthetic: boolean;
      seed: number;
      total_events: number;
      created_count: number;
      investigated_count: number;
      event_ids: string[];
    }>("/feeds/simulate", {
      method: "POST",
      body: JSON.stringify({ seed, auto_investigate: autoInvestigate }),
    }),

  getEvents: (params?: { feed_type?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.feed_type) qs.set("feed_type", params.feed_type);
    if (params?.status) qs.set("status", params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<FeedEvent[]>(`/events${suffix}`);
  },
  getEventDetail: (eventId: string) => request<FeedEvent>(`/events/${eventId}`),
  triggerInvestigation: (eventId: string, runSync = true) =>
    request<Investigation>(`/events/${eventId}/investigate?run_sync=${runSync}`, { method: "POST" }),

  getInvestigations: () => request<Investigation[]>("/investigations"),
  getInvestigationTrace: (investigationId: string) =>
    request<{ investigation: Investigation; actions: InvestigationAction[] }>(
      `/investigations/${investigationId}/trace`
    ),

  getIncidents: () => request<Incident[]>("/incidents"),
  getIncidentDetail: (incidentId: string) => request<IncidentDetail>(`/incidents/${incidentId}`),
  getIncidentGraph: (incidentId: string) => request<IncidentGraph>(`/incidents/${incidentId}/graph`),
  getIncidentTimeline: (incidentId: string) => request<IncidentTimeline>(`/incidents/${incidentId}/timeline`),
  getIncidentEvidence: (incidentId: string) => request<EvidenceItem[]>(`/incidents/${incidentId}/evidence`),
  getIncidentVerdict: (incidentId: string) => request<Verdict>(`/incidents/${incidentId}/verdict`),
  exportIncidentDossier: (incidentId: string) =>
    request<IncidentExportBundle>(`/incidents/${incidentId}/export`),

  getReviewQueue: () =>
    request<{
      high_evidence_concern: Array<{ incident: Incident; verdict: Verdict | null; latest_review: ReviewerDecision | null }>;
      high_uncertainty_concern: Array<{ incident: Incident; verdict: Verdict | null; latest_review: ReviewerDecision | null }>;
      reviewed: Array<{ incident: Incident; verdict: Verdict | null; latest_review: ReviewerDecision | null }>;
      counts: { high_evidence_concern: number; high_uncertainty_concern: number; reviewed: number };
    }>("/review-queue"),

  submitReview: (
    incidentId: string,
    payload: { decision: "accept" | "reject" | "inconclusive"; reviewer_name: string; notes: string }
  ) =>
    request<ReviewerDecision>(`/review/${incidentId}`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getBenchmarkReports: () => request<{ reports: BenchmarkReport[] }>("/benchmarks/reports"),
  getBenchmarkReport: (reportId: string) =>
    request<BenchmarkReport>(`/benchmarks/reports/${encodeURIComponent(reportId)}`),
  runBenchmark: (seed = 202701) =>
    request<BenchmarkReport>("/benchmarks/run", {
      method: "POST",
      body: JSON.stringify({ seed, include_ablation: true, save_report: true }),
    }),
};
