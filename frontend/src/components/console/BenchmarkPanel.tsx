import React, { useEffect, useState } from "react";
import { Download, Play, RefreshCw } from "lucide-react";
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

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { echoApi } from "@/services/api";
import type { BenchmarkReport } from "@/types/echointel";

export const BenchmarkPanel: React.FC = () => {
  const [reports, setReports] = useState<BenchmarkReport[]>([]);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [seed, setSeed] = useState(202701);
  const [error, setError] = useState<string | null>(null);

  const loadReports = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await echoApi.getBenchmarkReports();
      setReports(res.reports);
      if (res.reports.length > 0 && !selectedReportId) {
        setSelectedReportId(res.reports[0].report_id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load benchmark reports");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleRun = async () => {
    setRunning(true);
    setError(null);
    try {
      const report = await echoApi.runBenchmark(seed);
      setReports((prev) => [report, ...prev]);
      setSelectedReportId(report.report_id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Benchmark execution failed");
    } finally {
      setRunning(false);
    }
  };

  const active = reports.find((r) => r.report_id === selectedReportId) ?? reports[0];

  const handleDownloadReport = (report: BenchmarkReport) => {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${report.report_id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <Panel
        header={
          <div className="flex items-center gap-2">
            <span>Benchmark &amp; Ablation Suite</span>
            <Badge tone="amber">Synthetic Evaluation Splits</Badge>
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="bench-seed" className="text-xs text-text-secondary">
              Seed:
            </label>
            <input
              id="bench-seed"
              type="number"
              value={seed}
              onChange={(e) => setSeed(Number(e.target.value) || 202701)}
              className="w-24 rounded border border-border-subtle bg-bg-primary px-2.5 py-1 font-mono-data text-xs text-text-primary"
            />
            <Button variant="primary" size="sm" disabled={running} onClick={handleRun}>
              <Play className="h-3.5 w-3.5" />
              {running ? "Running..." : "Execute Experiment"}
            </Button>
            <Button variant="secondary" size="sm" onClick={loadReports}>
              <RefreshCw className="h-3.5 w-3.5" />
              Reload
            </Button>
          </div>
        }
      >
        <p className="text-xs leading-relaxed text-text-secondary">
          Executes all 4 architectures (
          <code className="text-text-primary">single_detector</code>,{" "}
          <code className="text-text-primary">fixed_multimodal</code>,{" "}
          <code className="text-text-primary">fixed_multiagent</code>,{" "}
          <code className="text-text-primary">adaptive_mosaic</code>) over
          incident-family-split synthetic scenarios. Uncalibrated discrete verdicts report{" "}
          <code className="text-text-primary">Brier</code> and{" "}
          <code className="text-text-primary">ECE</code> as{" "}
          <code className="text-text-primary">null</code> rather than fabricated probabilities.
        </p>

        {reports.length > 1 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
            <span className="text-[11px] font-bold uppercase text-text-muted">Saved Runs:</span>
            {reports.slice(0, 6).map((r) => (
              <button
                key={r.report_id}
                type="button"
                onClick={() => setSelectedReportId(r.report_id)}
                className={`rounded border px-2.5 py-1 text-[11px] transition-colors ${
                  active?.report_id === r.report_id
                    ? "border-accent-cyan bg-accent-cyan-dim text-accent-cyan font-bold"
                    : "border-border-subtle bg-bg-primary text-text-secondary hover:text-text-primary"
                }`}
              >
                {r.report_id}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="mt-3 rounded border border-status-danger/40 bg-status-danger/10 p-3 text-xs text-status-danger">
            {error}
          </div>
        )}
      </Panel>

      {loading ? (
        <Panel>
          <div className="py-8 text-center font-mono-data text-xs text-text-muted">
            Loading saved benchmark reports...
          </div>
        </Panel>
      ) : !active ? (
        <EmptyState
          title="No measured benchmark reports yet"
          description="Run the live experiment suite above to measure precision, recall, F1, lineage retrieval, clustering purity, tool-call cost, and latency."
          action={
            <Button variant="primary" size="sm" onClick={handleRun} disabled={running}>
              <Play className="h-3.5 w-3.5" />
              Run First Benchmark
            </Button>
          }
        />
      ) : (
        <>
          <Panel
            header={`Measured Baseline Comparison · ${active.report_id}`}
            actions={
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono-data text-[11px] text-text-muted">
                  Seed {active.seed} · {new Date(active.generated_at).toLocaleString()}
                </span>
                <Button variant="secondary" size="sm" onClick={() => handleDownloadReport(active)}>
                  <Download className="h-3.5 w-3.5" />
                  Download Report JSON
                </Button>
              </div>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-subtle text-[11px] uppercase text-text-muted">
                  <tr>
                    <th className="py-2 pr-3">System</th>
                    <th className="py-2 pr-3">Precision</th>
                    <th className="py-2 pr-3">Recall</th>
                    <th className="py-2 pr-3">F1</th>
                    <th className="py-2 pr-3">FPR</th>
                    <th className="py-2 pr-3">Lineage R@K</th>
                    <th className="py-2 pr-3">Cluster Purity</th>
                    <th className="py-2 pr-3">Tool Calls</th>
                    <th className="py-2">Latency (ms)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle font-mono-data">
                  {active.comparisons.map((row) => (
                    <tr
                      key={row.system}
                      className={row.system === "adaptive_mosaic" ? "bg-accent-cyan-dim/40" : ""}
                    >
                      <td className="py-2.5 pr-3 font-bold text-text-primary">{row.system}</td>
                      <td className="py-2.5 pr-3">{row.precision.toFixed(3)}</td>
                      <td className="py-2.5 pr-3">{row.recall.toFixed(3)}</td>
                      <td className="py-2.5 pr-3 font-bold text-accent-cyan">{row.f1.toFixed(3)}</td>
                      <td className="py-2.5 pr-3">{row.fpr.toFixed(3)}</td>
                      <td className="py-2.5 pr-3">{row.media_lineage_recall_at_k.toFixed(3)}</td>
                      <td className="py-2.5 pr-3">{row.incident_clustering_purity.toFixed(3)}</td>
                      <td className="py-2.5 pr-3">{row.mean_tool_calls.toFixed(2)}</td>
                      <td className="py-2.5">{row.mean_latency_ms.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={active.comparisons}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
                  <XAxis dataKey="system" stroke="#d4d4d4" fontSize={11} />
                  <YAxis stroke="#d4d4d4" fontSize={11} domain={[0, 1]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0a0a0a",
                      border: "1px solid #454545",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar dataKey="f1" name="F1 Score" fill="#22d3ee" />
                  <Bar dataKey="media_lineage_recall_at_k" name="Lineage Recall@K" fill="#10b981" />
                  <Bar dataKey="incident_clustering_purity" name="Clustering Purity" fill="#f59e0b" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          {active.ablation.length > 0 && (
            <Panel header="Measured Ablation Progression">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border-subtle text-[11px] uppercase text-text-muted">
                    <tr>
                      <th className="py-2 pr-3">Ablation Stage</th>
                      <th className="py-2 pr-3">F1</th>
                      <th className="py-2 pr-3">Lineage R@K</th>
                      <th className="py-2 pr-3">Cluster Purity</th>
                      <th className="py-2 pr-3">Traceability</th>
                      <th className="py-2">Brier / ECE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle font-mono-data">
                    {active.ablation.map((ab) => (
                      <tr key={ab.stage}>
                        <td className="py-2.5 pr-3 font-bold text-white">{ab.stage}</td>
                        <td className="py-2.5 pr-3 text-[#22d3ee]">{ab.metrics.f1.toFixed(3)}</td>
                        <td className="py-2.5 pr-3 text-[#34d399]">{ab.metrics.media_lineage_recall_at_k.toFixed(3)}</td>
                        <td className="py-2.5 pr-3 text-[#fbbf24]">{ab.metrics.incident_clustering_purity.toFixed(3)}</td>
                        <td className="py-2.5 pr-3">{ab.metrics.evidence_traceability_rate.toFixed(2)}</td>
                        <td className="py-2.5 text-text-muted">null (uncalibrated)</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </>
      )}
    </div>
  );
};
