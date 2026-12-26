import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { InvestigationAction } from "@/types/echointel";

type TraceFilter = "ALL" | "WITH_EVIDENCE" | "COMPLETED";

interface InvestigationTraceViewProps {
  actions: InvestigationAction[];
}

export const InvestigationTraceView: React.FC<InvestigationTraceViewProps> = ({ actions }) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [filterMode, setFilterMode] = useState<TraceFilter>("ALL");

  const filteredActions = useMemo(() => {
    if (filterMode === "WITH_EVIDENCE") {
      return actions.filter((a) => a.evidence_generated_count > 0);
    }
    if (filterMode === "COMPLETED") {
      return actions.filter((a) => a.execution_status === "completed");
    }
    return actions;
  }, [actions, filterMode]);

  const totalCost = useMemo(
    () => actions.reduce((sum, a) => sum + a.action_cost, 0),
    [actions]
  );
  const totalDurationMs = useMemo(
    () => actions.reduce((sum, a) => sum + a.duration_ms, 0),
    [actions]
  );

  const toggleOne = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const next: Record<string, boolean> = {};
    actions.forEach((a) => {
      next[a.id] = true;
    });
    setExpandedIds(next);
  };

  const collapseAll = () => {
    setExpandedIds({});
  };

  return (
    <div className="space-y-3">
      {actions.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3 text-xs text-text-secondary">
            <span>
              {filteredActions.length} of {actions.length} traced step(s)
            </span>
            <span className="font-mono-data text-[11px] text-[#22d3ee]">
              Total cost {totalCost.toFixed(1)} · {totalDurationMs.toFixed(1)} ms
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "ALL", label: "All Steps" },
                { id: "WITH_EVIDENCE", label: "With Evidence" },
                { id: "COMPLETED", label: "Completed" },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setFilterMode(btn.id)}
                className={`rounded border px-2 py-1 text-[11px] font-bold uppercase ${
                  filterMode === btn.id
                    ? "border-[#dc2626] bg-[#dc2626] text-white"
                    : "border-border-subtle text-text-muted hover:text-white"
                }`}
              >
                {btn.label}
              </button>
            ))}
            <Button variant="ghost" size="sm" onClick={expandAll}>
              <ChevronsUpDown className="h-3.5 w-3.5" />
              Expand All
            </Button>
            <Button variant="ghost" size="sm" onClick={collapseAll}>
              <ChevronsDownUp className="h-3.5 w-3.5" />
              Collapse All
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {filteredActions.map((act) => {
          const isOpen = !!expandedIds[act.id];
          return (
            <div key={act.id} className="rounded border border-border-subtle bg-bg-secondary">
              <button
                type="button"
                onClick={() => toggleOne(act.id)}
                className="flex w-full flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-bg-surface/60"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4 text-text-muted" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-text-muted" />
                  )}
                  <span className="font-mono-data text-xs font-bold text-accent-cyan">
                    #{String(act.step_index).padStart(2, "0")}
                  </span>
                  <span className="text-xs font-bold text-text-primary">{act.agent_name}</span>
                  <Badge tone="neutral">{act.tool_name}</Badge>
                  {act.evidence_generated_count > 0 && (
                    <Badge tone="success">+{act.evidence_generated_count} evidence</Badge>
                  )}
                </div>

                <div className="flex items-center gap-3 font-mono-data text-[11px] text-text-secondary">
                  <span>cost {act.action_cost.toFixed(1)}</span>
                  <span>{act.duration_ms.toFixed(2)} ms</span>
                  <Badge tone={act.execution_status === "completed" ? "success" : "danger"}>
                    {act.execution_status}
                  </Badge>
                </div>
              </button>

              <div className="border-t border-border-subtle/60 px-4 py-2 text-xs text-text-secondary">
                {act.reason}
              </div>

              {isOpen && (
                <div className="grid gap-3 border-t border-border-subtle bg-bg-primary/60 p-3.5 md:grid-cols-2">
                  <div>
                    <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-text-muted">
                      Input Payload
                    </div>
                    <pre className="max-h-48 overflow-auto rounded border border-border-subtle bg-bg-primary p-2.5 font-mono-data text-[11px] text-text-secondary">
                      {JSON.stringify(act.input_json, null, 2)}
                    </pre>
                  </div>
                  <div>
                    <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-text-muted">
                      Output Summary
                    </div>
                    <pre className="max-h-48 overflow-auto rounded border border-border-subtle bg-bg-primary p-2.5 font-mono-data text-[11px] text-text-secondary">
                      {JSON.stringify(act.output_json, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
