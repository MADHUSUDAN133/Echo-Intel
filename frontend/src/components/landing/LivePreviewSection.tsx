import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import {
  SHOWCASE_GRAPH,
  SHOWCASE_TRACE,
  SHOWCASE_VERDICT,
} from "@/data/syntheticShowcase";
import { EvidenceGraphCanvas } from "@/features/graph/EvidenceGraphCanvas";
import { InvestigationTraceView } from "@/features/trace/InvestigationTraceView";
import { VerdictSummaryPanel } from "@/features/verdict/VerdictSummaryPanel";
import { echoApi } from "@/services/api";
import type { IncidentGraph, InvestigationAction, Verdict } from "@/types/echointel";

export const LivePreviewSection: React.FC = () => {
  const [activeTab, setActiveTab] = useState<"graph" | "trace" | "verdict">("graph");
  const [graph, setGraph] = useState<IncidentGraph>(SHOWCASE_GRAPH);
  const [verdict, setVerdict] = useState<Verdict>(SHOWCASE_VERDICT);
  const [trace, setTrace] = useState<InvestigationAction[]>(SHOWCASE_TRACE);
  const [isLiveBacked, setIsLiveBacked] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const incidents = await echoApi.getIncidents();
        if (!mounted || incidents.length === 0) return;
        const detail = await echoApi.getIncidentDetail(incidents[0].id);
        const liveGraph = await echoApi.getIncidentGraph(incidents[0].id);
        if (!mounted) return;
        setGraph(liveGraph);
        if (detail.verdict) setVerdict(detail.verdict);
        if (detail.investigations.length > 0) {
          const t = await echoApi.getInvestigationTrace(detail.investigations[0].id);
          if (mounted && t.actions.length > 0) setTrace(t.actions);
        }
        setIsLiveBacked(true);
      } catch {
        // Backend offline or empty: keep deterministic synthetic snapshot
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <section id="live-preview" className="border-t border-border-subtle bg-bg-secondary/40 py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#ef4444]">
              05 / WORKSPACE ARCHITECTURE PREVIEW
            </div>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
              Built on real forensic views, not static slides.
            </h2>
            <p className="mt-3 text-base text-text-secondary">
              Inspect the same React Flow evidence graph, LangGraph trace, and dual-dimension
              verdict engine used inside the investigator console.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge tone={isLiveBacked ? "success" : "amber"}>
              {isLiveBacked ? "Connected to Live Backend" : "Synthetic Snapshot Preview"}
            </Badge>
            <Link to="/console">
              <Button variant="primary" size="sm">
                Open Full Console
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>

        <Panel
          className="mt-8"
          header={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("graph")}
                className={`rounded px-3 py-1 text-xs font-bold uppercase tracking-wider transition-colors ${
                  activeTab === "graph"
                    ? "bg-[#dc2626] text-white"
                    : "text-text-secondary hover:bg-bg-elevated hover:text-white"
                }`}
              >
                MOSAIC Evidence Graph
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("trace")}
                className={`rounded px-3 py-1 text-xs font-bold uppercase tracking-wider transition-colors ${
                  activeTab === "trace"
                    ? "bg-[#dc2626] text-white"
                    : "text-text-secondary hover:bg-bg-elevated hover:text-white"
                }`}
              >
                LangGraph Investigation Trace
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("verdict")}
                className={`rounded px-3 py-1 text-xs font-bold uppercase tracking-wider transition-colors ${
                  activeTab === "verdict"
                    ? "bg-[#dc2626] text-white"
                    : "text-text-secondary hover:bg-bg-elevated hover:text-white"
                }`}
              >
                Dual Verdict & Uncertainty
              </button>
            </div>
          }
          actions={
            <span className="font-mono-data text-[11px] text-text-muted">
              {graph.graph_metrics.node_count} nodes · {graph.graph_metrics.edge_count} edges
            </span>
          }
        >
          {activeTab === "graph" && <EvidenceGraphCanvas graph={graph} heightClass="h-[440px]" />}
          {activeTab === "trace" && <InvestigationTraceView actions={trace} />}
          {activeTab === "verdict" && <VerdictSummaryPanel verdict={verdict} />}
        </Panel>
      </div>
    </section>
  );
};
