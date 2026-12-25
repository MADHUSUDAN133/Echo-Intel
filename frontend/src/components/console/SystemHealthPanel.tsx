import React, { useEffect, useState } from "react";
import { Cpu, Database, HardDrive, RefreshCw } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { MetricTile } from "@/components/ui/MetricTile";
import { Panel } from "@/components/ui/Panel";
import { echoApi } from "@/services/api";
import type { ModelStatusItem, SystemHealth, SystemMetrics } from "@/types/echointel";

export const SystemHealthPanel: React.FC = () => {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [models, setModels] = useState<ModelStatusItem[]>([]);
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [h, m, met] = await Promise.all([
        echoApi.getHealth(),
        echoApi.getModelsStatus(),
        echoApi.getMetrics(),
      ]);
      setHealth(h);
      setModels(m.models);
      setMetrics(met);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to inspect backend system health");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) {
    return (
      <Panel>
        <div className="py-8 text-center font-mono-data text-xs text-text-muted">
          Checking backend services, database, and GPU/CPU compute profile...
        </div>
      </Panel>
    );
  }

  if (error || !health) {
    return (
      <EmptyState
        variant="error"
        title="SYSTEM HEALTH CHECK FAILED"
        description={error ?? "Backend health response unavailable."}
        action={
          <Button variant="secondary" size="sm" onClick={load}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Health Check
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Badge tone={health.status === "healthy" ? "success" : "danger"}>
            System {health.status}
          </Badge>
          <span className="font-mono-data text-xs text-text-secondary">
            DB dialect: {health.database.dialect}
          </span>
        </div>
        <Button variant="secondary" size="sm" onClick={load}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Health
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Compute Device"
          value={health.compute.active_device.toUpperCase()}
          detail={health.compute.gpu_name ?? "CPU fallback mode"}
          accent="cyan"
        />
        <MetricTile
          label="VRAM Budget"
          value={health.compute.vram_total_mb ? `${health.compute.vram_total_mb} MiB` : "N/A"}
          detail={
            health.compute.vram_headroom_mb != null
              ? `Headroom: ${health.compute.vram_headroom_mb} MiB · Cap: ${health.compute.max_gpu_concurrency}`
              : `Concurrency cap: ${health.compute.max_gpu_concurrency}`
          }
        />
        <MetricTile
          label="Processing Failures"
          value={metrics?.failed_investigations ?? 0}
          detail={`${metrics?.completed_investigations ?? 0} completed`}
          accent={(metrics?.failed_investigations ?? 0) > 0 ? "danger" : "success"}
        />
        <MetricTile
          label="Avg Investigation Latency"
          value={`${metrics?.avg_investigation_latency_ms ?? 0} ms`}
          detail={`Active queue: ${metrics?.active_investigations ?? 0}`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          header={
            <span className="flex items-center gap-2">
              <Database className="h-4 w-4 text-accent-cyan" />
              Feed Adapter Status
            </span>
          }
        >
          <div className="space-y-2">
            {health.adapters.map((a) => (
              <div
                key={a.adapter}
                className="flex items-center justify-between rounded border border-border-subtle bg-bg-primary px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-mono-data font-medium text-text-primary">{a.adapter}</div>
                  <div className="text-[11px] text-text-muted">Feed format: {a.feed_type}</div>
                </div>
                <div className="flex items-center gap-2">
                  {a.synthetic && <Badge tone="amber">Synthetic</Badge>}
                  <Badge tone={a.status === "ready" ? "success" : "neutral"}>{a.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel
          header={
            <span className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-accent-cyan" />
              Lazy-Loaded Model & Forensic Registry
            </span>
          }
        >
          <div className="space-y-2">
            {models.map((mod) => (
              <div
                key={mod.key}
                className="flex items-center justify-between rounded border border-border-subtle bg-bg-primary px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-mono-data font-medium text-text-primary">{mod.name}</div>
                  <div className="text-[11px] text-text-muted">{mod.role}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="neutral">{mod.backend}</Badge>
                  <Badge tone={mod.loaded ? "success" : "cyan"}>
                    {mod.loaded ? `loaded (${mod.device})` : "lazy-ready"}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel
        header={
          <span className="flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-accent-cyan" />
            Runtime Configuration Flags
          </span>
        }
      >
        <div className="grid gap-2 font-mono-data text-xs text-text-secondary sm:grid-cols-3">
          <div>Offline mode: <span className="text-[#22d3ee]">{String(health.compute.offline_mode)}</span></div>
          <div>Local ML enabled: <span className="text-[#34d399]">{String(health.compute.local_ml_enabled)}</span></div>
          <div>PyTorch: <span className="text-white">{health.compute.torch_version ?? "not detected"}</span></div>
        </div>
      </Panel>
    </div>
  );
};
