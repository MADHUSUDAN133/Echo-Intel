import React, { useState } from "react";
import { ArrowRight, Check, GitBranch, Layers, ScanSearch, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/Badge";

const LINEAGE_VARIANTS = [
  { label: "Cropped 480x270", phashSim: 0.91, dhashSim: 0.88, elaNote: "Uniform compression" },
  { label: "JPEG Q52 Re-encode", phashSim: 0.94, dhashSim: 0.9, elaNote: "Consistent profile" },
  { label: "Screenshot + Banner", phashSim: 0.84, dhashSim: 0.81, elaNote: "Border overlay detected" },
  { label: "Unrelated Hard Negative", phashSim: 0.41, dhashSim: 0.39, elaNote: "Below merge threshold" },
];

const CLAIM_DIFF_PAIRS = [
  {
    id: "v1-v3",
    label: "V01 Baseline -> V03 Screenshot",
    rows: [
      { field: "location", from: "Northbridge Bay-4", to: "Sector-9 District", changed: true, tone: "amber" },
      { field: "quantity", from: "420 customers", to: "140,000 residents", changed: true, tone: "amber" },
      { field: "event_label", from: "breaker_trip", to: "alleged_explosion", changed: true, tone: "danger" },
      { field: "claim_date", from: "2026-11-14", to: "2026-11-14 (unchanged)", changed: false, tone: "success" },
    ],
  },
  {
    id: "v3-v4",
    label: "V03 Screenshot -> V04 Audio Note",
    rows: [
      { field: "subject", from: "Sector-9 District", to: "Sector-9 power plant", changed: true, tone: "amber" },
      { field: "action", from: "explosion / blackout", to: "sabotage / evacuation", changed: true, tone: "danger" },
      { field: "quantity", from: "140,000 residents", to: "140,000 households", changed: true, tone: "amber" },
      { field: "claim_date", from: "2026-11-14", to: "2026-11-14 (unchanged)", changed: false, tone: "success" },
    ],
  },
];

const PLANNER_ACTIONS = [
  { action: "claim_extraction", cost: 0.8, utility: 5.3, agent: "Narrative" },
  { action: "related_post_retrieval", cost: 1.0, utility: 5.0, agent: "Correlation" },
  { action: "counter_evidence_search", cost: 1.3, utility: 5.8, agent: "Counter-Evidence" },
  { action: "media_authenticity_analysis", cost: 1.6, utility: 3.6, agent: "Media" },
  { action: "frame_extraction", cost: 1.4, utility: 0.0, agent: "Skipped (if no video)" },
];

export const MosaicSection: React.FC = () => {
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [selectedDiffIdx, setSelectedDiffIdx] = useState(0);
  const [budgetCap, setBudgetCap] = useState(4.5);

  const activeVariant = LINEAGE_VARIANTS[selectedVariantIdx];
  const activeDiff = CLAIM_DIFF_PAIRS[selectedDiffIdx];

  // Simulate greedy utility-per-cost selection within interactive budget slider
  let runningCost = 0;
  const budgetDecisions = PLANNER_ACTIONS.map((item) => {
    const applicable = item.utility > 0;
    const fits = applicable && runningCost + item.cost <= budgetCap;
    if (fits) runningCost += item.cost;
    return { ...item, selected: fits };
  });

  return (
    <section id="mosaic" className="border-t border-border-subtle bg-bg-secondary/50 py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#ef4444]">
            03 / MOSAIC METHODOLOGY
          </div>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-text-primary sm:text-4xl">
            The methodology behind ECHOINTEL.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-text-secondary">
            MOSAIC — Multimodal Origin, Semantic Adaptation and Incident Correlation — integrates
            four distinct investigative modules into an auditable evidence workflow.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {/* Pillar A: Cross-Modal Media Lineage */}
          <div className="cyber-dossier rounded p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white">
                <ScanSearch className="h-4 w-4 text-[#22d3ee]" />
                A. Cross-Modal Media Lineage
              </div>
              <Badge tone="cyan">pHash · dHash · FAISS</Badge>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-text-secondary">
              Detects potentially related visual and audio assets despite cropping, resizing,
              re-encoding, and screenshot framing. Similarity is treated as an investigative signal,
              never standalone proof.
            </p>

            <div className="mt-5 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                Interactive Transformation Probe (Synthetic)
              </div>
              <div className="grid grid-cols-2 gap-2">
                {LINEAGE_VARIANTS.map((v, idx) => (
                  <button
                    key={v.label}
                    type="button"
                    onClick={() => setSelectedVariantIdx(idx)}
                    className={`rounded border px-3 py-2 text-left text-xs transition-colors ${
                      idx === selectedVariantIdx
                        ? "border-accent-cyan bg-bg-surface text-text-primary"
                        : "border-border-subtle bg-bg-secondary text-text-secondary hover:border-border-strong"
                    }`}
                  >
                    <div className="font-bold">{v.label}</div>
                    <div className="mt-0.5 font-mono-data text-[11px] text-accent-cyan">
                      pHash {(v.phashSim * 100).toFixed(0)}%
                    </div>
                  </button>
                ))}
              </div>
              <div className="mt-3 rounded border border-border-subtle bg-bg-primary p-3.5 font-mono-data text-xs">
                <div className="flex items-center justify-between text-text-secondary">
                  <span>Perceptual Hash Similarity</span>
                  <span className="font-bold text-text-primary">{activeVariant.phashSim.toFixed(2)}</span>
                </div>
                <div className="mt-1.5 h-2 w-full rounded bg-bg-surface">
                  <div
                    className={`h-2 rounded transition-all ${
                      activeVariant.phashSim >= 0.72 ? "bg-[#22d3ee]" : "bg-text-muted"
                    }`}
                    style={{ width: `${activeVariant.phashSim * 100}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-text-muted">
                  <span>Difference Hash: {activeVariant.dhashSim.toFixed(2)}</span>
                  <span>{activeVariant.elaNote}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Pillar B: Narrative Mutation Detection */}
          <div className="cyber-dossier rounded p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white">
                <GitBranch className="h-4 w-4 text-[#fbbf24]" />
                B. Narrative Mutation Detection
              </div>
              <Badge tone="amber">Structured Claim Schema</Badge>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-text-secondary">
              Extracts structured fields — subject, action, location, date, time, quantity, event,
              and attribution — to pinpoint exactly how claims mutate across reposts.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {CLAIM_DIFF_PAIRS.map((pair, idx) => (
                <button
                  key={pair.id}
                  type="button"
                  onClick={() => setSelectedDiffIdx(idx)}
                  className={`rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    idx === selectedDiffIdx
                      ? "border-[#f59e0b] bg-[#f59e0b]/15 text-[#fbbf24]"
                      : "border-border-subtle bg-bg-primary text-text-secondary hover:text-white"
                  }`}
                >
                  {pair.label}
                </button>
              ))}
            </div>

            <div className="mt-3 overflow-hidden rounded border border-border-subtle bg-bg-primary">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-subtle bg-bg-surface/60 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                  <tr>
                    <th className="px-3 py-2">Field</th>
                    <th className="px-3 py-2">Prior Claim</th>
                    <th className="px-3 py-2">Compared Claim</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle font-mono-data text-[12px]">
                  {activeDiff.rows.map((r) => (
                    <tr key={r.field}>
                      <td className="px-3 py-2 text-text-secondary">{r.field}</td>
                      <td className="px-3 py-2 text-white">{r.from}</td>
                      <td
                        className={`px-3 py-2 font-semibold ${
                          r.tone === "danger"
                            ? "text-[#ef4444]"
                            : r.tone === "amber"
                            ? "text-[#fbbf24]"
                            : "text-[#34d399]"
                        }`}
                      >
                        {r.to}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pillar C: Adaptive Evidence Investigation */}
          <div className="cyber-dossier rounded p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white">
                <Layers className="h-4 w-4 text-[#22d3ee]" />
                C. Adaptive Evidence Investigation
              </div>
              <Badge tone="cyan">LangGraph Planner</Badge>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-text-secondary">
              Instead of blindly executing every model on every post, the planner ranks candidate
              forensic actions by heuristic utility-per-cost and stops once budget or sufficiency
              criteria are met.
            </p>

            <div className="mt-4 flex items-center justify-between gap-3 rounded border border-border-subtle bg-bg-primary px-3 py-2 text-xs">
              <label htmlFor="budget-slider" className="font-semibold text-text-secondary">
                Tool Budget Cap: <span className="text-accent-cyan">{budgetCap.toFixed(1)}</span>
              </label>
              <input
                id="budget-slider"
                type="range"
                min={1.5}
                max={6.0}
                step={0.5}
                value={budgetCap}
                onChange={(e) => setBudgetCap(Number(e.target.value))}
                className="w-40 accent-[#2ab8d9]"
              />
            </div>

            <div className="mt-3 space-y-2">
              {budgetDecisions.map((item) => (
                <div
                  key={item.action}
                  className="flex items-center justify-between gap-3 rounded border border-border-subtle bg-bg-primary px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-sm border ${
                        item.selected
                          ? "border-accent-cyan bg-accent-cyan-dim text-accent-cyan"
                          : "border-border-subtle text-text-muted"
                      }`}
                    >
                      {item.selected && <Check className="h-3 w-3" />}
                    </span>
                    <span className="font-semibold text-text-primary">{item.action}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="text-text-muted">{item.agent}</span>
                    <span className={item.selected ? "font-bold text-accent-cyan" : "text-text-muted"}>
                      cost {item.cost.toFixed(1)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Pillar D: Incident Reconstruction */}
          <div className="cyber-dossier rounded p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white">
                <ShieldCheck className="h-4 w-4 text-[#10b981]" />
                D. Incident Reconstruction
              </div>
              <Badge tone="success">NetworkX + Conservative Merge</Badge>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-text-secondary">
              Connects posts, media hashes, claims, mutations, and counter-evidence in an auditable
              incident graph. Incidents never merge from a single weak signal, and earliest observed
              content is never conflated with real-world origin.
            </p>

            <div className="mt-5 rounded border border-border-subtle bg-bg-primary p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="rounded border border-border-strong bg-bg-surface px-3 py-1.5 font-semibold text-white">
                  Post V01 + V03
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[#22d3ee]" />
                <div className="rounded border border-[#f59e0b]/60 bg-bg-surface px-3 py-1.5 font-semibold text-[#fbbf24]">
                  Mutation (3 fields)
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[#ef4444]" />
                <div className="rounded border border-[#22d3ee] bg-bg-surface px-3 py-1.5 font-bold text-[#22d3ee]">
                  Incident Graph
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border-subtle pt-3 text-xs font-semibold sm:grid-cols-4">
                <div className="text-white">CONTAINS</div>
                <div className="text-[#22d3ee]">SIMILAR_TO</div>
                <div className="text-[#ef4444]">MUTATES</div>
                <div className="text-[#34d399]">SUPPORTS</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
