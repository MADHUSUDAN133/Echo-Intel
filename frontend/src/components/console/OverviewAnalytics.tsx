import React, { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Panel } from "@/components/ui/Panel";
import type { FeedEvent, Incident } from "@/types/echointel";

interface OverviewAnalyticsProps {
  events: FeedEvent[];
  incidents: Incident[];
  queueCounts?: {
    high_evidence_concern: number;
    high_uncertainty_concern: number;
    reviewed: number;
  };
}

export const OverviewAnalytics: React.FC<OverviewAnalyticsProps> = ({
  events,
  incidents,
  queueCounts,
}) => {
  const channelData = useMemo(() => {
    const channels = ["social", "messaging", "video"] as const;
    return channels.map((ch) => {
      const subset = events.filter((e) => e.feed_type === ch);
      return {
        channel: ch.toUpperCase(),
        total: subset.length,
        completed: subset.filter((e) => e.processing_status === "completed").length,
      };
    });
  }, [events]);

  const incidentRiskData = useMemo(() => {
    return incidents.map((inc) => ({
      code: inc.incident_code,
      priority: Math.round(inc.priority_score * 100),
      uncertainty: Math.round(inc.uncertainty_score * 100),
    }));
  }, [incidents]);

  const totalQueue =
    (queueCounts?.high_evidence_concern ?? 0) +
    (queueCounts?.high_uncertainty_concern ?? 0) +
    (queueCounts?.reviewed ?? 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel header="FEED CHANNEL COVERAGE & PROCESSING TELEMETRY">
          {events.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-xs text-text-muted">
              No feed events yet. Simulate synthetic feeds to populate channel charts.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={channelData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
                  <XAxis dataKey="channel" stroke="#d4d4d4" fontSize={11} />
                  <YAxis stroke="#d4d4d4" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0a0a0a",
                      border: "1px solid #454545",
                      fontSize: "12px",
                      color: "#ffffff",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar dataKey="total" name="INGESTED EVENTS" fill="#22d3ee" />
                  <Bar dataKey="completed" name="INVESTIGATED" fill="#10b981" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel header="INCIDENT PRIORITY VS. EXPLICIT UNCERTAINTY (%)">
          {incidents.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-xs text-text-muted">
              No reconstructed incidents yet. Run an investigation to view risk bars.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={incidentRiskData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
                  <XAxis dataKey="code" stroke="#d4d4d4" fontSize={11} />
                  <YAxis stroke="#d4d4d4" fontSize={11} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0a0a0a",
                      border: "1px solid #454545",
                      fontSize: "12px",
                      color: "#ffffff",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar dataKey="priority" name="PRIORITY (%)" fill="#ef4444" />
                  <Bar dataKey="uncertainty" name="UNCERTAINTY (%)" fill="#f59e0b" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>

      {queueCounts && (
        <Panel header="TRIAGE QUEUE ALLOCATION & HUMAN REVIEW PROGRESS">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                label: "HIGH EVIDENCE CONCERN",
                count: queueCounts.high_evidence_concern,
                barClass: "bg-[#ef4444]",
              },
              {
                label: "HIGH UNCERTAINTY CONCERN",
                count: queueCounts.high_uncertainty_concern,
                barClass: "bg-[#f59e0b]",
              },
              {
                label: "COMPLETED HUMAN REVIEWS",
                count: queueCounts.reviewed,
                barClass: "bg-[#10b981]",
              },
            ].map((item) => {
              const pct = totalQueue > 0 ? Math.round((item.count / totalQueue) * 100) : 0;
              return (
                <div
                  key={item.label}
                  className="rounded border border-border-subtle bg-bg-primary p-3"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                    <span className="text-text-secondary">{item.label}</span>
                    <span className="text-white">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full rounded bg-bg-surface">
                    <div
                      className={`h-2 rounded transition-all ${item.barClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      )}
    </div>
  );
};
