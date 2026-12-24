import React, { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, Clock, FileWarning, GitCompare } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import type { IncidentTimeline, TimelineEntry } from "@/types/echointel";

interface TimeMachineTimelineProps {
  timeline: IncidentTimeline;
  compact?: boolean;
}

export const TimeMachineTimeline: React.FC<TimeMachineTimelineProps> = ({
  timeline,
  compact = false,
}) => {
  const entries = timeline.entries;
  const [leftIdx, setLeftIdx] = useState(0);
  const [rightIdx, setRightIdx] = useState(Math.max(0, Math.min(entries.length - 1, 2)));

  const leftEntry: TimelineEntry | undefined = entries[leftIdx];
  const rightEntry: TimelineEntry | undefined = entries[rightIdx];

  const elapsedMinutesDelta = useMemo(() => {
    if (!leftEntry || !rightEntry) return null;
    const t1 = new Date(leftEntry.observed_timestamp).getTime();
    const t2 = new Date(rightEntry.observed_timestamp).getTime();
    const diffMin = Math.round((t2 - t1) / 60000);
    return diffMin >= 0 ? `+${diffMin} min` : `${diffMin} min`;
  }, [leftEntry, rightEntry]);

  const fieldComparison = useMemo(() => {
    if (!leftEntry || !rightEntry) return [];
    const c1 = leftEntry.claims[0];
    const c2 = rightEntry.claims[0];
    if (!c1 && !c2) return [];
    const fields: Array<{ key: string; label: string }> = [
      { key: "subject", label: "Subject" },
      { key: "action", label: "Action" },
      { key: "location", label: "Location" },
      { key: "claim_date", label: "Date" },
      { key: "claim_time", label: "Time" },
      { key: "quantity", label: "Quantity" },
      { key: "event_label", label: "Event Class" },
      { key: "source_attribution", label: "Attribution" },
    ];
    return fields.map((f) => {
      const v1 = (c1?.[f.key as keyof typeof c1] as string | null) ?? "—";
      const v2 = (c2?.[f.key as keyof typeof c2] as string | null) ?? "—";
      return { ...f, from: v1, to: v2, changed: v1 !== v2 };
    });
  }, [leftEntry, rightEntry]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-subtle bg-bg-surface/70 px-3.5 py-2.5 text-xs text-text-secondary">
        <span className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 text-[#22d3ee]" />
          <span>{timeline.origin_disclaimer}</span>
        </span>
        {timeline.is_synthetic && <Badge tone="amber">Synthetic Scenario</Badge>}
      </div>

      {/* Chronological Timeline Track */}
      <div className="relative space-y-3 border-l border-border-strong pl-5">
        {entries.map((entry, idx) => {
          const isSelectedLeft = idx === leftIdx;
          const isSelectedRight = idx === rightIdx;
          return (
            <div
              key={entry.event_id}
              className={`relative rounded-md border p-3.5 transition-colors ${
                isSelectedLeft || isSelectedRight
                  ? "border-accent-cyan/70 bg-bg-surface"
                  : "border-border-subtle bg-bg-secondary hover:border-border-strong"
              }`}
            >
              <span
                className={`absolute -left-[25px] top-4 h-2.5 w-2.5 rounded-full border ${
                  entry.is_earliest_observed
                    ? "border-accent-cyan bg-accent-cyan"
                    : "border-border-strong bg-bg-primary"
                }`}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-data text-xs font-semibold text-accent-cyan">
                    V{String(entry.version_index).padStart(2, "0")}
                  </span>
                  <Badge tone="neutral">{entry.feed_type}</Badge>
                  <Badge tone="neutral">{entry.content_type}</Badge>
                  {entry.is_earliest_observed && (
                    <Badge tone="cyan">Earliest Observed Version</Badge>
                  )}
                  {entry.mutations_from_previous.length > 0 && (
                    <Badge tone="danger">
                      {entry.mutations_from_previous[0].mutation_severity.toUpperCase()} MUTATION
                    </Badge>
                  )}
                </div>

                {!compact && entries.length > 1 && (
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setLeftIdx(idx)}
                      className={`rounded border px-2 py-0.5 ${
                        isSelectedLeft
                          ? "border-accent-cyan bg-accent-cyan-dim text-accent-cyan"
                          : "border-border-subtle text-text-secondary hover:text-text-primary"
                      }`}
                    >
                      Compare A
                    </button>
                    <button
                      type="button"
                      onClick={() => setRightIdx(idx)}
                      className={`rounded border px-2 py-0.5 ${
                        isSelectedRight
                          ? "border-accent-amber bg-accent-amber-dim text-accent-amber"
                          : "border-border-subtle text-text-secondary hover:text-text-primary"
                      }`}
                    >
                      Compare B
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-2 grid gap-1 text-xs text-text-secondary sm:grid-cols-2">
                <div>
                  Source handle: <span className="font-mono-data text-text-primary">{entry.source_handle}</span>
                </div>
                <div className="font-mono-data text-[11px]">
                  Observed: {new Date(entry.observed_timestamp).toISOString().replace("T", " ").slice(0, 19)} UTC
                  {entry.source_timestamp && (
                    <span className="ml-2 text-text-muted">
                      | Source: {new Date(entry.source_timestamp).toISOString().slice(11, 19)} UTC
                    </span>
                  )}
                </div>
              </div>

              <p className="mt-2 text-sm leading-relaxed text-text-primary">{entry.caption_text}</p>

              {entry.mutations_from_previous.length > 0 && (
                <div className="mt-2.5 rounded border border-status-danger/30 bg-status-danger/10 px-3 py-2 text-xs text-text-primary">
                  <div className="flex items-center gap-1.5 font-medium text-status-danger">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Changes from preceding claim
                  </div>
                  <p className="mt-1 text-text-secondary">{entry.mutations_from_previous[0].explanation}</p>
                </div>
              )}

              {entry.unresolved_links.length > 0 && (
                <div className="mt-2 flex items-center gap-1.5 text-[11px] text-accent-amber">
                  <FileWarning className="h-3.5 w-3.5 shrink-0" />
                  <span>{entry.unresolved_links[0]}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Side-by-Side Version Comparison */}
      {!compact && leftEntry && rightEntry && entries.length > 1 && (
        <div className="rounded border border-border-strong bg-bg-secondary p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <GitCompare className="h-4 w-4 text-[#22d3ee]" />
              Version Comparison: V{String(leftEntry.version_index).padStart(2, "0")}
              <ArrowRight className="h-3.5 w-3.5 text-text-muted" />
              V{String(rightEntry.version_index).padStart(2, "0")}
            </div>
            <span className="font-mono-data text-xs text-[#22d3ee]">
              {fieldComparison.filter((f) => f.changed).length} field(s) mutated
              {elapsedMinutesDelta ? ` · Δ ${elapsedMinutesDelta} observed` : ""}
            </span>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-subtle text-[11px] uppercase tracking-wider text-text-muted">
                  <th className="py-2 pr-4">Claim Field</th>
                  <th className="py-2 pr-4">Version {leftEntry.version_index} (Base)</th>
                  <th className="py-2">Version {rightEntry.version_index} (Compared)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                <tr>
                  <td className="py-2 pr-4 font-medium text-text-secondary">Observed Timestamp</td>
                  <td className="py-2 pr-4 font-mono-data text-[#22d3ee]">
                    {new Date(leftEntry.observed_timestamp).toISOString().replace("T", " ").slice(0, 19)} UTC
                  </td>
                  <td className="py-2 font-mono-data text-[#22d3ee]">
                    {new Date(rightEntry.observed_timestamp).toISOString().replace("T", " ").slice(0, 19)} UTC
                  </td>
                </tr>
                {fieldComparison.map((row) => (
                  <tr key={row.key} className={row.changed ? "bg-[#dc2626]/5" : ""}>
                    <td className="py-2 pr-4 font-medium text-text-secondary">{row.label}</td>
                    <td className="py-2 pr-4 font-mono-data text-[#34d399]">{row.from}</td>
                    <td
                      className={`py-2 font-mono-data ${
                        row.changed ? "font-bold text-[#fbbf24]" : "text-text-secondary"
                      }`}
                    >
                      {row.to}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
