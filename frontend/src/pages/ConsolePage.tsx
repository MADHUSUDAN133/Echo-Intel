import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Clock,
  Cpu,
  Download,
  FileCheck2,
  GitBranch,
  Home,
  Layers,
  ListChecks,
  Menu,
  Play,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  Terminal,
  X,
} from "lucide-react";

import { EchoLogo } from "@/components/EchoLogo";
import { BenchmarkPanel } from "@/components/console/BenchmarkPanel";
import { OverviewAnalytics } from "@/components/console/OverviewAnalytics";
import { SystemHealthPanel } from "@/components/console/SystemHealthPanel";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { MetricTile } from "@/components/ui/MetricTile";
import { Panel } from "@/components/ui/Panel";
import { EvidenceGraphCanvas } from "@/features/graph/EvidenceGraphCanvas";
import { TimeMachineTimeline } from "@/features/timeline/TimeMachineTimeline";
import { InvestigationTraceView } from "@/features/trace/InvestigationTraceView";
import { VerdictSummaryPanel } from "@/features/verdict/VerdictSummaryPanel";
import { echoApi } from "@/services/api";
import type {
  FeedEvent,
  Incident,
  IncidentDetail,
  IncidentGraph,
  IncidentTimeline,
  Investigation,
  InvestigationAction,
  ReviewerDecision,
  SystemMetrics,
  Verdict,
} from "@/types/echointel";

type ConsoleTab =
  | "overview"
  | "live"
  | "incidents"
  | "graph"
  | "time-machine"
  | "trace"
  | "review"
  | "benchmark"
  | "health";

const NAV_ITEMS: Array<{ id: ConsoleTab; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: "overview", label: "OVERVIEW", icon: Layers },
  { id: "live", label: "LIVE INTELLIGENCE", icon: Radio },
  { id: "incidents", label: "INCIDENTS", icon: ShieldCheck },
  { id: "graph", label: "MOSAIC EVIDENCE GRAPH", icon: GitBranch },
  { id: "time-machine", label: "DISINFORMATION TIME MACHINE", icon: Clock },
  { id: "trace", label: "INVESTIGATION TRACE", icon: Terminal },
  { id: "review", label: "REVIEW QUEUE", icon: ListChecks },
  { id: "benchmark", label: "BENCHMARK", icon: BarChart3 },
  { id: "health", label: "SYSTEM HEALTH", icon: Cpu },
];

function resolveMediaPreviewUrl(storagePath: string): string | null {
  const normalized = storagePath.replace(/\\/g, "/");
  const idx = normalized.indexOf("synthetic/");
  if (idx !== -1 && (normalized.endsWith(".png") || normalized.endsWith(".jpg") || normalized.endsWith(".jpeg"))) {
    return `/media/${normalized.slice(idx)}`;
  }
  return null;
}

export const ConsolePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get("tab") as ConsoleTab) || "overview";
  const [activeTab, setActiveTab] = useState<ConsoleTab>(
    NAV_ITEMS.some((n) => n.id === initialTab) ? initialTab : "overview"
  );

  // Local demonstration investigator session
  const [analystHandle, setAnalystHandle] = useState<string>(
    () => sessionStorage.getItem("echointel_analyst") || "demo-investigator"
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [events, setEvents] = useState<FeedEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<FeedEvent | null>(null);
  const [feedFilter, setFeedFilter] = useState<string>("all");
  const [eventSearch, setEventSearch] = useState<string>("");
  const [evidenceFilter, setEvidenceFilter] = useState<string>("ALL");
  const [rerunningEventId, setRerunningEventId] = useState<string | null>(null);

  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [incidentQuery, setIncidentQuery] = useState<string>("");
  const [exportingDossier, setExportingDossier] = useState<boolean>(false);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [incidentDetail, setIncidentDetail] = useState<IncidentDetail | null>(null);
  const [incidentGraph, setIncidentGraph] = useState<IncidentGraph | null>(null);
  const [incidentTimeline, setIncidentTimeline] = useState<IncidentTimeline | null>(null);
  const [investigations, setInvestigations] = useState<Investigation[]>([]);
  const [selectedInvId, setSelectedInvId] = useState<string | null>(null);
  const [traceActions, setTraceActions] = useState<InvestigationAction[]>([]);
  const [reviewQueue, setReviewQueue] = useState<{
    high_evidence_concern: Array<{ incident: Incident; verdict: Verdict | null; latest_review: ReviewerDecision | null }>;
    high_uncertainty_concern: Array<{ incident: Incident; verdict: Verdict | null; latest_review: ReviewerDecision | null }>;
    reviewed: Array<{ incident: Incident; verdict: Verdict | null; latest_review: ReviewerDecision | null }>;
    counts: { high_evidence_concern: number; high_uncertainty_concern: number; reviewed: number };
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchTab = (tab: ConsoleTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const refreshAll = useCallback(async () => {
    setError(null);
    try {
      const [m, evs, incs, invs, rq] = await Promise.all([
        echoApi.getMetrics(),
        echoApi.getEvents(),
        echoApi.getIncidents(),
        echoApi.getInvestigations(),
        echoApi.getReviewQueue(),
      ]);
      setMetrics(m);
      setEvents(evs);
      setIncidents(incs);
      setInvestigations(invs);
      setReviewQueue(rq);
      if (!selectedIncidentId && incs.length > 0) {
        setSelectedIncidentId(incs[0].id);
      }
      if (!selectedInvId && invs.length > 0) {
        setSelectedInvId(invs[0].id);
      }
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Unable to connect to ECHOINTEL backend API on /api. Start FastAPI server to inspect live data."
      );
    } finally {
      setLoading(false);
    }
  }, [selectedIncidentId, selectedInvId]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (activeTab !== "live") return;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${protocol}//${window.location.host}/api/ws/live`);
      ws.onmessage = () => {
        refreshAll();
      };
    } catch {
      // Fallback to polling
    }
    const timer = window.setInterval(refreshAll, 10000);
    return () => {
      if (ws) ws.close();
      window.clearInterval(timer);
    };
  }, [activeTab, refreshAll]);

  useEffect(() => {
    if (!selectedIncidentId) return;
    let mounted = true;
    (async () => {
      try {
        const [detail, graph, tl] = await Promise.all([
          echoApi.getIncidentDetail(selectedIncidentId),
          echoApi.getIncidentGraph(selectedIncidentId),
          echoApi.getIncidentTimeline(selectedIncidentId),
        ]);
        if (!mounted) return;
        setIncidentDetail(detail);
        setIncidentGraph(graph);
        setIncidentTimeline(tl);
      } catch {
        // Ignore transient fetch errors
      }
    })();
    return () => {
      mounted = false;
    };
  }, [selectedIncidentId]);

  useEffect(() => {
    if (!selectedInvId) return;
    let mounted = true;
    (async () => {
      try {
        const res = await echoApi.getInvestigationTrace(selectedInvId);
        if (mounted) setTraceActions(res.actions);
      } catch {
        // Ignore
      }
    })();
    return () => {
      mounted = false;
    };
  }, [selectedInvId]);

  const handleSimulateBatch = async () => {
    setSimulating(true);
    setError(null);
    try {
      await echoApi.simulateScenarios(202701, true);
      await refreshAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Simulation failed");
    } finally {
      setSimulating(false);
    }
  };

  const handleOpenEvent = async (eventId: string) => {
    try {
      const detail = await echoApi.getEventDetail(eventId);
      setSelectedEvent(detail);
    } catch {
      // Ignore
    }
  };

  const handleInvestigateEvent = async (eventId: string) => {
    setRerunningEventId(eventId);
    try {
      await echoApi.triggerInvestigation(eventId, true);
      await refreshAll();
      await handleOpenEvent(eventId);
    } finally {
      setRerunningEventId(null);
    }
  };

  const handleSubmitReview = async (
    incidentId: string,
    payload: { decision: "accept" | "reject" | "inconclusive"; reviewer_name: string; notes: string }
  ) => {
    await echoApi.submitReview(incidentId, payload);
    await refreshAll();
    const updated = await echoApi.getIncidentDetail(incidentId);
    setIncidentDetail(updated);
  };

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (feedFilter !== "all" && ev.feed_type !== feedFilter) return false;
      if (eventSearch.trim()) {
        const q = eventSearch.toLowerCase();
        return (
          ev.external_id.toLowerCase().includes(q) ||
          ev.caption_text.toLowerCase().includes(q) ||
          ev.source_handle.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [events, feedFilter, eventSearch]);

  const filteredEvidences = useMemo(() => {
    if (!incidentDetail) return [];
    if (evidenceFilter === "ALL") return incidentDetail.evidences;
    return incidentDetail.evidences.filter((x) => x.evidence_direction === evidenceFilter);
  }, [incidentDetail, evidenceFilter]);

  const filteredIncidents = useMemo(() => {
    const q = incidentQuery.trim().toLowerCase();
    if (!q) return incidents;
    return incidents.filter(
      (inc) =>
        inc.incident_code.toLowerCase().includes(q) ||
        inc.title.toLowerCase().includes(q) ||
        inc.review_queue.toLowerCase().includes(q) ||
        (inc.scenario_family ?? "").toLowerCase().includes(q)
    );
  }, [incidents, incidentQuery]);

  const handleExportDossier = async (incidentId: string, code: string) => {
    setExportingDossier(true);
    try {
      const bundle = await echoApi.exportIncidentDossier(incidentId);
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${code.toLowerCase()}-audit-dossier.json`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export audit dossier");
    } finally {
      setExportingDossier(false);
    }
  };

  const incidentMediaAssets = useMemo(() => {
    if (!incidentDetail) return [];
    return incidentDetail.events.flatMap((ev) =>
      (ev.media_assets ?? []).map((asset) => ({
        ...asset,
        eventExternalId: ev.external_id,
        feedType: ev.feed_type,
      }))
    );
  }, [incidentDetail]);

  const IncidentSelector = () => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
            ACTIVE INCIDENT:
          </span>
          <select
            value={selectedIncidentId ?? ""}
            onChange={(e) => setSelectedIncidentId(e.target.value)}
            aria-label="Select incident"
            className="rounded border border-border-strong bg-bg-primary px-3 py-1.5 text-xs font-semibold text-white focus:border-[#dc2626] focus:outline-none"
          >
            {incidents.map((inc) => (
              <option key={inc.id} value={inc.id}>
                {inc.incident_code} — {inc.title} ({inc.review_queue})
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-text-muted" />
            <input
              type="text"
              value={incidentQuery}
              onChange={(e) => setIncidentQuery(e.target.value)}
              placeholder="Search code, title, or queue..."
              aria-label="Filter incidents"
              className="rounded border border-border-subtle bg-bg-primary pl-8 pr-3 py-1 text-xs text-white focus:border-[#dc2626] focus:outline-none"
            />
          </div>
          {incidentQuery && (
            <Button variant="ghost" size="sm" onClick={() => setIncidentQuery("")}>
              CLEAR
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => switchTab("incidents")}>
            INCIDENT DOSSIER
          </Button>
          <Button variant="ghost" size="sm" onClick={() => switchTab("graph")}>
            EVIDENCE GRAPH
          </Button>
          <Button variant="ghost" size="sm" onClick={() => switchTab("time-machine")}>
            TIME MACHINE
          </Button>
        </div>
      </div>

      {/* Quick Clickable Incident Cards */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {filteredIncidents.map((inc) => {
          const isActive = inc.id === selectedIncidentId;
          return (
            <button
              key={inc.id}
              type="button"
              onClick={() => setSelectedIncidentId(inc.id)}
              className={`rounded border p-3 text-left transition-colors ${
                isActive
                  ? "border-[#dc2626] bg-[#dc2626]/15"
                  : "border-border-subtle bg-bg-secondary hover:border-white/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase text-[#ef4444]">
                  {inc.incident_code}
                </span>
                <Badge tone={inc.review_queue === "high_evidence_concern" ? "danger" : "amber"}>
                  {inc.review_queue === "high_evidence_concern" ? "HIGH EVIDENCE" : "UNCERTAINTY"}
                </Badge>
              </div>
              <div className="mt-1 truncate text-xs font-bold uppercase text-white">
                {inc.title}
              </div>
              <div className="mt-1 text-[11px] text-text-muted">
                Priority {(inc.priority_score * 100).toFixed(0)}% · Uncertainty {(inc.uncertainty_score * 100).toFixed(0)}%
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-text-primary">
      {/* Liquid Glass Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-white/15 bg-black/45 backdrop-blur-xl backdrop-saturate-150 shadow-[0_8px_32px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.16)]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-expanded={sidebarOpen}
              aria-label="Toggle console sidebar"
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-all ${
                sidebarOpen
                  ? "border-[#dc2626] bg-[#dc2626] text-white"
                  : "border-white/20 bg-white/5 text-white hover:border-white/45 hover:bg-white/10"
              }`}
            >
              {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              <span>MENU</span>
            </button>

            <Link to="/" className="shrink-0">
              <EchoLogo size={28} />
            </Link>

            <div className="hidden border-l border-white/15 pl-3 md:block">
              <h1 className="text-sm font-bold uppercase tracking-wider text-white">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
              </h1>
              <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                SOC CONSOLE · ANALYST: {analystHandle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={simulating}
              onClick={handleSimulateBatch}
            >
              <Play className="h-3.5 w-3.5" />
              {simulating ? "SIMULATING..." : "SIMULATE SYNTHETIC FEED"}
            </Button>
            <Button variant="secondary" size="sm" onClick={refreshAll}>
              <RefreshCw className="h-3.5 w-3.5" />
              REFRESH
            </Button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
          {sidebarOpen && (
            <aside className="w-full shrink-0 border-b border-white/15 bg-bg-secondary p-4 lg:w-64 lg:border-b-0 lg:border-r">
              <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                <span className="text-xs font-bold uppercase tracking-widest text-[#ef4444]">
                  SOC WORKSPACE
                </span>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close console menu"
                  className="rounded border border-border-subtle p-1 text-text-secondary hover:border-white hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav className="mt-3 flex flex-wrap gap-1 lg:flex-col" aria-label="Workspace Views">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        switchTab(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`flex items-center gap-2.5 rounded px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider transition-colors ${
                        active
                          ? "border border-[#dc2626] bg-[#dc2626] text-white"
                          : "border border-transparent text-text-secondary hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="mt-5 border-t border-border-subtle pt-4">
                <div className="text-[10px] font-bold uppercase tracking-widest text-text-muted">
                  DEMO INVESTIGATOR SESSION
                </div>
                <input
                  type="text"
                  value={analystHandle}
                  onChange={(e) => {
                    setAnalystHandle(e.target.value);
                    sessionStorage.setItem("echointel_analyst", e.target.value);
                  }}
                  aria-label="Investigator handle"
                  className="mt-1.5 w-full rounded border border-border-subtle bg-bg-primary px-2.5 py-1.5 text-xs font-semibold text-white focus:border-[#dc2626] focus:outline-none"
                />
                <div className="mt-3 flex flex-col gap-1.5">
                  <Link
                    to="/docs"
                    onClick={() => setSidebarOpen(false)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-secondary hover:text-white"
                  >
                    <FileCheck2 className="h-3.5 w-3.5 text-[#22d3ee]" />
                    DOCUMENTATION
                  </Link>
                  <Link
                    to="/"
                    onClick={() => setSidebarOpen(false)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-secondary hover:text-white"
                  >
                    <Home className="h-3.5 w-3.5 text-white" />
                    RETURN TO LANDING
                  </Link>
                </div>
              </div>
            </aside>
          )}

          {/* Main Workspace Area (Always 100% Visible) */}
          <div className="min-w-0 flex-1 overflow-x-hidden">

        <main className="p-6">
          {error && (
            <div className="mb-4">
              <EmptyState
                variant="error"
                title="BACKEND CONNECTION ERROR"
                description={error}
                action={
                  <Button variant="secondary" size="sm" onClick={refreshAll}>
                    RETRY CONNECTION
                  </Button>
                }
              />
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-xs font-bold uppercase tracking-widest text-text-muted">
              LOADING DATABASE-BACKED INVESTIGATION STATE...
            </div>
          ) : (
            <>
              {/* 1. OVERVIEW */}
              {activeTab === "overview" && (
                <div className="space-y-6">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <MetricTile
                      label="FEED MONITORING"
                      value={metrics?.total_feeds ?? 0}
                      detail="Active simulated adapters"
                      accent="cyan"
                    />
                    <MetricTile
                      label="INGESTED EVENTS"
                      value={metrics?.total_events ?? 0}
                      detail="Database-backed observations"
                    />
                    <MetricTile
                      label="CANDIDATE INCIDENTS"
                      value={metrics?.total_incidents ?? 0}
                      detail={`${metrics?.total_mutations ?? 0} claim mutations`}
                      accent="amber"
                    />
                    <MetricTile
                      label="PENDING REVIEWS"
                      value={metrics?.pending_reviews ?? 0}
                      detail={`${metrics?.total_reviews ?? 0} reviewed`}
                      accent={(metrics?.pending_reviews ?? 0) > 0 ? "danger" : "success"}
                    />
                    <MetricTile
                      label="EVIDENCE ITEMS"
                      value={metrics?.total_evidences ?? 0}
                      detail={`Avg latency ${metrics?.avg_investigation_latency_ms ?? 0} ms`}
                      accent="success"
                    />
                  </div>

                  {incidents.length === 0 ? (
                    <EmptyState
                      title="NO INGESTED FEED EVENTS IN DATABASE YET"
                      description="Run the deterministic synthetic feed simulator to ingest multi-channel social, messaging, and video scenarios and watch LangGraph reconstruct incidents."
                      action={
                        <Button variant="primary" size="sm" onClick={handleSimulateBatch} disabled={simulating}>
                          <Play className="h-3.5 w-3.5" />
                          RUN SYNTHETIC SCENARIO BATCH
                        </Button>
                      }
                    />
                  ) : (
                    <>
                      <OverviewAnalytics
                        events={events}
                        incidents={incidents}
                        queueCounts={reviewQueue?.counts}
                      />

                      <div className="grid gap-4 lg:grid-cols-2">
                        <Panel
                          header="CANDIDATE INCIDENTS"
                          actions={
                            <Button variant="ghost" size="sm" onClick={() => switchTab("incidents")}>
                              INSPECT ALL
                            </Button>
                          }
                        >
                          <div className="space-y-2.5">
                            {incidents.map((inc) => (
                              <button
                                key={inc.id}
                                type="button"
                                onClick={() => {
                                  setSelectedIncidentId(inc.id);
                                  switchTab("incidents");
                                }}
                                className="flex w-full items-center justify-between gap-3 rounded border border-border-subtle bg-bg-primary p-3 text-left hover:border-[#dc2626]"
                              >
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono-data text-xs font-bold text-[#ef4444]">
                                      {inc.incident_code}
                                    </span>
                                    {inc.is_synthetic && <Badge tone="amber">SYNTHETIC</Badge>}
                                  </div>
                                  <div className="mt-1 text-xs font-bold uppercase text-white">
                                    {inc.title}
                                  </div>
                                </div>
                                <div className="text-right text-[11px]">
                                  <Badge
                                    tone={
                                      inc.review_queue === "high_evidence_concern"
                                        ? "danger"
                                        : "neutral"
                                    }
                                  >
                                    {inc.review_queue.replace(/_/g, " ")}
                                  </Badge>
                                  <div className="mt-1 text-text-muted">
                                    UNCERTAINTY {(inc.uncertainty_score * 100).toFixed(0)}%
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                        </Panel>

                        <Panel
                          header="RECENT LANGGRAPH INVESTIGATIONS"
                          actions={
                            <Button variant="ghost" size="sm" onClick={() => switchTab("trace")}>
                              VIEW TRACES
                            </Button>
                          }
                        >
                          <div className="space-y-2">
                            {investigations.slice(0, 6).map((inv) => (
                              <button
                                key={inv.id}
                                type="button"
                                onClick={() => {
                                  setSelectedInvId(inv.id);
                                  switchTab("trace");
                                }}
                                className="flex w-full items-center justify-between rounded border border-border-subtle bg-bg-primary px-3 py-2 text-left text-xs hover:border-white/50"
                              >
                                <div>
                                  <div className="font-bold uppercase text-white">
                                    {inv.id.slice(0, 8)} · {inv.mode}
                                  </div>
                                  <div className="text-[11px] text-text-muted">
                                    {inv.stopping_reason ?? inv.status}
                                  </div>
                                </div>
                                <div className="text-right text-[11px]">
                                  <Badge tone={inv.status === "completed" ? "success" : "danger"}>
                                    {inv.status}
                                  </Badge>
                                  <div className="mt-1 text-text-muted">
                                    {inv.total_steps} steps · cost {inv.total_cost.toFixed(1)}
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                        </Panel>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* 2. LIVE INTELLIGENCE */}
              {activeTab === "live" && (
                <div className="space-y-4">
                  <Panel
                    header={
                      <span className="flex items-center gap-2">
                        <Activity className="h-4 w-4 text-[#ef4444]" />
                        CONTINUOUSLY MONITORED SIMULATED FEED STREAM
                      </span>
                    }
                    actions={<Badge tone="cyan">{filteredEvents.length} / {events.length} EVENTS</Badge>}
                  >
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-3">
                      <div className="flex flex-wrap gap-1.5">
                        {(["all", "social", "messaging", "video"] as const).map((ft) => (
                          <button
                            key={ft}
                            type="button"
                            onClick={() => setFeedFilter(ft)}
                            className={`rounded border px-3 py-1 text-xs font-bold uppercase tracking-wider transition-colors ${
                              feedFilter === ft
                                ? "border-[#dc2626] bg-[#dc2626] text-white"
                                : "border-border-subtle bg-bg-primary text-text-secondary hover:text-white"
                            }`}
                          >
                            {ft}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-text-muted" />
                          <input
                            type="text"
                            value={eventSearch}
                            onChange={(e) => setEventSearch(e.target.value)}
                            placeholder="Filter ID, handle, or text..."
                            className="rounded border border-border-subtle bg-bg-primary pl-8 pr-3 py-1 text-xs text-white focus:border-[#dc2626] focus:outline-none"
                          />
                        </div>
                        {(feedFilter !== "all" || eventSearch) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setFeedFilter("all");
                              setEventSearch("");
                            }}
                          >
                            CLEAR
                          </Button>
                        )}
                      </div>
                    </div>

                    {filteredEvents.length === 0 ? (
                      <EmptyState
                        title="NO MATCHING FEED EVENTS"
                        description="Adjust filters or click 'SIMULATE SYNTHETIC FEED' above to ingest simulated social, messaging, and video observations."
                      />
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-border-subtle text-[11px] font-bold uppercase tracking-wider text-text-muted">
                            <tr>
                              <th className="py-2 pr-3">EVENT ID</th>
                              <th className="py-2 pr-3">FEED</th>
                              <th className="py-2 pr-3">FORMAT</th>
                              <th className="py-2 pr-3">OBSERVED (UTC)</th>
                              <th className="py-2 pr-3">STATUS</th>
                              <th className="py-2 pr-3">PRIORITY</th>
                              <th className="py-2">ACTION</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border-subtle">
                            {filteredEvents.map((ev) => (
                              <tr key={ev.id} className="hover:bg-bg-surface/40">
                                <td className="py-2 pr-3 font-bold text-[#ef4444]">
                                  {ev.external_id}
                                </td>
                                <td className="py-2 pr-3">
                                  <Badge tone="neutral">{ev.feed_type}</Badge>
                                </td>
                                <td className="py-2 pr-3 text-text-secondary">
                                  {ev.content_type}
                                </td>
                                <td className="py-2 pr-3 text-[11px] text-text-secondary">
                                  {new Date(ev.observed_timestamp).toISOString().slice(0, 19).replace("T", " ")}
                                </td>
                                <td className="py-2 pr-3">
                                  <Badge tone={ev.processing_status === "completed" ? "success" : "danger"}>
                                    {ev.processing_status}
                                  </Badge>
                                </td>
                                <td className="py-2 pr-3 uppercase text-white">{ev.priority}</td>
                                <td className="py-2">
                                  <div className="flex gap-1.5">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleOpenEvent(ev.id)}
                                    >
                                      OPEN
                                    </Button>
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      disabled={rerunningEventId === ev.id}
                                      onClick={() => handleInvestigateEvent(ev.id)}
                                    >
                                      {rerunningEventId === ev.id ? "RUNNING..." : "RE-RUN"}
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Panel>

                  {selectedEvent && (
                    <Panel
                      header={`EVENT DOSSIER · ${selectedEvent.external_id}`}
                      actions={
                        <div className="flex gap-2">
                          {selectedEvent.incident_id && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setSelectedIncidentId(selectedEvent.incident_id);
                                switchTab("incidents");
                              }}
                            >
                              OPEN INCIDENT
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => setSelectedEvent(null)}>
                            CLOSE
                          </Button>
                        </div>
                      }
                    >
                      <p className="text-sm text-white">{selectedEvent.caption_text}</p>
                      <div className="mt-3 grid gap-3 md:grid-cols-2">
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                            EXTRACTED CLAIMS
                          </div>
                          <pre className="mt-1 max-h-48 overflow-auto rounded border border-border-subtle bg-bg-primary p-2.5 text-[11px] text-text-secondary">
                            {JSON.stringify(selectedEvent.claims ?? [], null, 2)}
                          </pre>
                        </div>
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                            MEDIA FORENSIC SIGNALS
                          </div>
                          <pre className="mt-1 max-h-48 overflow-auto rounded border border-border-subtle bg-bg-primary p-2.5 text-[11px] text-text-secondary">
                            {JSON.stringify(selectedEvent.media_assets ?? [], null, 2)}
                          </pre>
                        </div>
                      </div>
                    </Panel>
                  )}
                </div>
              )}

              {/* 3. INCIDENTS */}
              {activeTab === "incidents" && (
                <div className="space-y-4">
                  {incidents.length === 0 ? (
                    <EmptyState
                      title="NO INCIDENTS RECONSTRUCTED YET"
                      description="Simulate synthetic feeds to cluster correlated posts and generate incident verdicts."
                    />
                  ) : (
                    <>
                      <IncidentSelector />
                      {incidentDetail && (
                        <div className="space-y-4">
                          <Panel
                            header={`${incidentDetail.incident.incident_code} — ${incidentDetail.incident.title}`}
                            actions={
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge tone={incidentDetail.incident.is_synthetic ? "amber" : "cyan"}>
                                  {incidentDetail.incident.is_synthetic ? "SYNTHETIC SCENARIO" : "SANDBOX"}
                                </Badge>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  disabled={exportingDossier}
                                  onClick={() =>
                                    handleExportDossier(
                                      incidentDetail.incident.id,
                                      incidentDetail.incident.incident_code
                                    )
                                  }
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  {exportingDossier ? "EXPORTING..." : "EXPORT JSON DOSSIER"}
                                </Button>
                              </div>
                            }
                          >
                            <p className="text-sm leading-relaxed text-text-secondary">
                              {incidentDetail.incident.summary}
                            </p>
                          </Panel>

                          {incidentDetail.verdict && (
                            <Panel header="INDEPENDENT VERDICT & HUMAN REVIEW">
                              <VerdictSummaryPanel
                                verdict={incidentDetail.verdict}
                                reviews={incidentDetail.reviews}
                                onSubmitReview={(p) =>
                                  handleSubmitReview(incidentDetail.incident.id, {
                                    ...p,
                                    reviewer_name: p.reviewer_name || analystHandle,
                                  })
                                }
                              />
                            </Panel>
                          )}

                          {/* Media Forensic Assets Gallery */}
                          {incidentMediaAssets.length > 0 && (
                            <Panel header={`ATTACHED MEDIA & FORENSIC FINGERPRINTS (${incidentMediaAssets.length})`}>
                              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                                {incidentMediaAssets.map((asset) => {
                                  const previewUrl = resolveMediaPreviewUrl(asset.storage_path);
                                  const sig = asset.forensic_signals_json as Record<string, unknown>;
                                  return (
                                    <div
                                      key={asset.id}
                                      className="rounded border border-border-subtle bg-bg-primary p-3 text-xs"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold uppercase text-[#ef4444]">
                                          {asset.eventExternalId}
                                        </span>
                                        <Badge tone="neutral">{asset.media_type}</Badge>
                                      </div>
                                      {previewUrl && (
                                        <div className="mt-2 overflow-hidden rounded border border-border-subtle bg-black">
                                          <img
                                            src={previewUrl}
                                            alt={`Synthetic asset for ${asset.eventExternalId}`}
                                            className="h-36 w-full object-cover"
                                          />
                                        </div>
                                      )}
                                      <div className="mt-2 space-y-1 text-[11px] text-text-secondary">
                                        <div>SHA-256: <span className="text-white">{asset.sha256.slice(0, 16)}...</span></div>
                                        {asset.phash && (
                                          <div>pHash: <span className="text-white">{asset.phash}</span></div>
                                        )}
                                        {asset.audio_fingerprint && (
                                          <div>Audio FP: <span className="text-white">{asset.audio_fingerprint}</span></div>
                                        )}
                                        <div>
                                          Signal:{" "}
                                          <span className="font-bold uppercase text-[#ef4444]">
                                            {String(sig.tamper_indicator ?? "recorded")}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </Panel>
                          )}

                          <div className="grid gap-4 lg:grid-cols-2">
                            <Panel
                              header={`AUDITABLE EVIDENCE (${filteredEvidences.length})`}
                              actions={
                                <div className="flex flex-wrap gap-1">
                                  {(["ALL", "SUPPORTS", "CONTRADICTS", "NEUTRAL"] as const).map((dir) => (
                                    <button
                                      key={dir}
                                      type="button"
                                      onClick={() => setEvidenceFilter(dir)}
                                      className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                                        evidenceFilter === dir
                                          ? "border-[#dc2626] bg-[#dc2626] text-white"
                                          : "border-border-subtle text-text-muted hover:text-white"
                                      }`}
                                    >
                                      {dir}
                                    </button>
                                  ))}
                                </div>
                              }
                            >
                              <div className="max-h-96 space-y-2.5 overflow-auto">
                                {filteredEvidences.map((evd) => (
                                  <div
                                    key={evd.id}
                                    className="rounded border border-border-subtle bg-bg-primary p-3 text-xs"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-bold uppercase text-white">
                                        {evd.tool_name}
                                      </span>
                                      <Badge
                                        tone={
                                          evd.evidence_direction === "SUPPORTS"
                                            ? "success"
                                            : evd.evidence_direction === "CONTRADICTS"
                                            ? "danger"
                                            : "neutral"
                                        }
                                      >
                                        {evd.evidence_direction}
                                      </Badge>
                                    </div>
                                    <p className="mt-1.5 text-white">{evd.finding}</p>
                                    <p className="mt-1 text-[11px] text-text-muted">{evd.explanation}</p>
                                  </div>
                                ))}
                              </div>
                            </Panel>

                            <Panel header={`CLAIM MUTATIONS (${incidentDetail.mutations.length})`}>
                              {incidentDetail.mutations.length === 0 ? (
                                <p className="text-xs text-text-muted">
                                  No structured field mutations recorded across events in this incident.
                                </p>
                              ) : (
                                <div className="max-h-96 space-y-2.5 overflow-auto">
                                  {incidentDetail.mutations.map((m) => (
                                    <div
                                      key={m.id}
                                      className="rounded border border-[#dc2626]/50 bg-bg-primary p-3 text-xs"
                                    >
                                      <div className="flex items-center justify-between">
                                        <Badge tone="danger">
                                          {m.mutation_severity.toUpperCase()} SEVERITY
                                        </Badge>
                                        <span className="text-[11px] text-text-muted">
                                          SIM {m.semantic_similarity.toFixed(2)}
                                        </span>
                                      </div>
                                      <p className="mt-2 text-white">{m.explanation}</p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </Panel>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* 4. MOSAIC EVIDENCE GRAPH */}
              {activeTab === "graph" && (
                <div className="space-y-4">
                  {incidents.length === 0 || !incidentGraph ? (
                    <EmptyState
                      title="NO INCIDENT GRAPH AVAILABLE"
                      description="Ingest and investigate simulated events to build a NetworkX / React Flow evidence graph."
                    />
                  ) : (
                    <>
                      <IncidentSelector />
                      <Panel
                        header="MOSAIC EVIDENCE GRAPH (CLICK ANY NODE TO INSPECT PROVENANCE)"
                        actions={
                          <span className="text-xs font-bold uppercase text-text-secondary">
                            {incidentGraph.graph_metrics.node_count} NODES ·{" "}
                            {incidentGraph.graph_metrics.edge_count} EDGES
                          </span>
                        }
                      >
                        <EvidenceGraphCanvas graph={incidentGraph} heightClass="h-[580px]" />
                      </Panel>
                    </>
                  )}
                </div>
              )}

              {/* 5. DISINFORMATION TIME MACHINE */}
              {activeTab === "time-machine" && (
                <div className="space-y-4">
                  {incidents.length === 0 || !incidentTimeline ? (
                    <EmptyState
                      title="NO TIMELINE DATA AVAILABLE"
                      description="Simulate synthetic feeds to inspect chronological media variants and claim mutations."
                    />
                  ) : (
                    <>
                      <IncidentSelector />
                      <Panel header={`DISINFORMATION TIME MACHINE · ${incidentTimeline.incident_title}`}>
                        <TimeMachineTimeline timeline={incidentTimeline} />
                      </Panel>
                    </>
                  )}
                </div>
              )}

              {/* 6. INVESTIGATION TRACE */}
              {activeTab === "trace" && (
                <div className="space-y-4">
                  {investigations.length === 0 ? (
                    <EmptyState
                      title="NO LANGGRAPH INVESTIGATION TRACES YET"
                      description="Run a synthetic feed simulation or investigate an event to view step-by-step agent actions."
                    />
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase text-text-muted">
                          INVESTIGATION RUN:
                        </span>
                        <select
                          value={selectedInvId ?? ""}
                          onChange={(e) => setSelectedInvId(e.target.value)}
                          aria-label="Select investigation run"
                          className="rounded border border-border-strong bg-bg-primary px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          {investigations.map((inv) => (
                            <option key={inv.id} value={inv.id}>
                              {inv.id.slice(0, 8)} · {inv.mode} · {inv.total_steps} steps · {inv.status}
                            </option>
                          ))}
                        </select>
                      </div>
                      <Panel header="LANGGRAPH AGENT EXECUTION TRACE">
                        <InvestigationTraceView actions={traceActions} />
                      </Panel>
                    </>
                  )}
                </div>
              )}

              {/* 7. REVIEW QUEUE */}
              {activeTab === "review" && reviewQueue && (
                <div className="space-y-6">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <MetricTile
                      label="HIGH EVIDENCE CONCERN"
                      value={reviewQueue.counts.high_evidence_concern}
                      accent="danger"
                    />
                    <MetricTile
                      label="HIGH UNCERTAINTY CONCERN"
                      value={reviewQueue.counts.high_uncertainty_concern}
                      accent="amber"
                    />
                    <MetricTile
                      label="COMPLETED HUMAN REVIEWS"
                      value={reviewQueue.counts.reviewed}
                      accent="success"
                    />
                  </div>

                  {(
                    [
                      {
                        title: "QUEUE A — HIGH EVIDENCE CONCERN",
                        items: reviewQueue.high_evidence_concern,
                        tone: "danger" as const,
                      },
                      {
                        title: "QUEUE B — HIGH UNCERTAINTY CONCERN",
                        items: reviewQueue.high_uncertainty_concern,
                        tone: "amber" as const,
                      },
                    ] as const
                  ).map((q) => (
                    <Panel key={q.title} header={q.title} actions={<Badge tone={q.tone}>{q.items.length}</Badge>}>
                      {q.items.length === 0 ? (
                        <p className="text-xs text-text-muted">No pending incidents in this queue.</p>
                      ) : (
                        <div className="space-y-4">
                          {q.items.map((item) => (
                            <div
                              key={item.incident.id}
                              className="rounded border border-border-strong bg-bg-primary p-4"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2.5">
                                <div>
                                  <span className="text-xs font-bold uppercase text-[#ef4444]">
                                    {item.incident.incident_code}
                                  </span>
                                  <h3 className="text-sm font-bold uppercase text-white">
                                    {item.incident.title}
                                  </h3>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedIncidentId(item.incident.id);
                                    switchTab("incidents");
                                  }}
                                >
                                  INSPECT EVIDENCE
                                </Button>
                              </div>
                              {item.verdict && (
                                <div className="mt-3">
                                  <VerdictSummaryPanel
                                    verdict={item.verdict}
                                    onSubmitReview={(p) =>
                                      handleSubmitReview(item.incident.id, {
                                        ...p,
                                        reviewer_name: p.reviewer_name || analystHandle,
                                      })
                                    }
                                  />
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </Panel>
                  ))}

                  <Panel
                    header="REVIEWED DECISIONS ARCHIVE"
                    actions={<Badge tone="success">{reviewQueue.reviewed.length}</Badge>}
                  >
                    {reviewQueue.reviewed.length === 0 ? (
                      <p className="text-xs text-text-muted">
                        No human decisions persisted yet. Submit a review decision above to log it here.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {reviewQueue.reviewed.map((item) => (
                          <div
                            key={item.incident.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-subtle bg-bg-primary px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <span className="font-bold uppercase text-[#ef4444]">
                                {item.incident.incident_code}
                              </span>{" "}
                              <span className="font-bold uppercase text-white">
                                {item.incident.title}
                              </span>
                              {item.latest_review?.notes && (
                                <div className="mt-1 text-text-secondary">
                                  Note: &ldquo;{item.latest_review.notes}&rdquo;
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge tone="success">
                                {item.latest_review?.decision.toUpperCase()} · {item.latest_review?.reviewer_name}
                              </Badge>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setSelectedIncidentId(item.incident.id);
                                  switchTab("incidents");
                                }}
                              >
                                VIEW
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Panel>
                </div>
              )}

              {/* 8. BENCHMARK */}
              {activeTab === "benchmark" && <BenchmarkPanel />}

              {/* 9. SYSTEM HEALTH */}
              {activeTab === "health" && <SystemHealthPanel />}
            </>
          )}
        </main>
        </div>
      </div>
    </div>
  );
};
