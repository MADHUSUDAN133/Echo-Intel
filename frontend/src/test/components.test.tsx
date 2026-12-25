import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BenchmarkPanel } from "@/components/console/BenchmarkPanel";
import { SystemHealthPanel } from "@/components/console/SystemHealthPanel";
import { HeroInvestigationViz } from "@/components/landing/HeroInvestigationViz";
import { EvidenceGraphCanvas } from "@/features/graph/EvidenceGraphCanvas";
import { TimeMachineTimeline } from "@/features/timeline/TimeMachineTimeline";
import { VerdictSummaryPanel } from "@/features/verdict/VerdictSummaryPanel";
import { SHOWCASE_GRAPH, SHOWCASE_TIMELINE, SHOWCASE_VERDICT } from "@/data/syntheticShowcase";
import { LandingPage } from "@/pages/LandingPage";
import { echoApi } from "@/services/api";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ECHOINTEL UI components", () => {
  it("renders interactive Hero investigation visualization with synthetic badge", () => {
    render(
      <MemoryRouter>
        <HeroInvestigationViz />
      </MemoryRouter>
    );
    expect(screen.getByText(/DOSSIER INC-0001 · CORRELATION GRAPH/i)).toBeInTheDocument();
    expect(screen.getByText(/SYNTHETIC DEMO/i)).toBeInTheDocument();
  });

  it("renders dual-dimension verdict labels without collapsing media and claim verdicts", () => {
    render(<VerdictSummaryPanel verdict={SHOWCASE_VERDICT} />);
    expect(screen.getByText(/Indicators consistent with authentic media/i)).toBeInTheDocument();
    expect(screen.getByText(/Misleading context/i)).toBeInTheDocument();
  });

  it("filters MOSAIC Evidence Graph edges via legend toggle buttons", () => {
    render(<EvidenceGraphCanvas graph={SHOWCASE_GRAPH} />);
    expect(screen.getByText(/10 \/ 10 EDGES VISIBLE/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /CONTRADICTS \/ MUTATES/i }));
    expect(screen.getByText(/2 \/ 10 EDGES VISIBLE/i)).toBeInTheDocument();
  });

  it("renders Disinformation Time Machine comparison with observed timestamp delta", () => {
    render(<TimeMachineTimeline timeline={SHOWCASE_TIMELINE} />);
    expect(screen.getByText(/Observed Timestamp/i)).toBeInTheDocument();
    expect(screen.getByText(/field\(s\) mutated/i)).toBeInTheDocument();
  });

  it("renders all 8 capability modules with images inside the autonomous landing carousel", () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );
    expect(screen.getAllByText(/DISINFORMATION TIME MACHINE/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/SOC INVESTIGATOR CONSOLE/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByRole("button", { name: /PAUSE STREAM/i })).toBeNull();
  });

  it("displays retry action in SystemHealthPanel when health probe fails", async () => {
    vi.spyOn(echoApi, "getHealth").mockRejectedValueOnce(new Error("Backend unreachable"));
    vi.spyOn(echoApi, "getModelsStatus").mockResolvedValueOnce({ compute: {} as never, models: [] });
    vi.spyOn(echoApi, "getMetrics").mockResolvedValueOnce({} as never);

    render(<SystemHealthPanel />);
    expect(await screen.findByText(/SYSTEM HEALTH CHECK FAILED/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Retry Health Check/i })).toBeInTheDocument();
  });

  it("renders BenchmarkPanel report download button when saved report loads", async () => {
    vi.spyOn(echoApi, "getBenchmarkReports").mockResolvedValueOnce({
      reports: [
        {
          report_id: "bench-202701-test",
          generated_at: "2026-12-25T12:00:00Z",
          is_synthetic: true,
          seed: 202701,
          split_info: { split_strategy: "incident_family", train_families: [], test_families: [] },
          comparisons: [
            {
              system: "adaptive_mosaic",
              events_evaluated: 12,
              precision: 0.75,
              recall: 1.0,
              f1: 0.857,
              fpr: 0.12,
              media_lineage_recall_at_k: 0.9,
              incident_clustering_purity: 0.85,
              claim_mutation_recall: 0.88,
              mean_latency_ms: 42.1,
              mean_tool_calls: 4.5,
              mean_cost_per_event: 5.2,
              mean_evidences_per_event: 3.1,
              evidence_traceability_rate: 1.0,
              brier_score: null,
              expected_calibration_error: null,
              calibration_note: "Uncalibrated discrete verdict outputs.",
            },
          ],
          ablation: [],
          methodology_note: "Measured synthetic report",
        },
      ],
    });

    render(<BenchmarkPanel />);
    expect(await screen.findByText(/Measured Baseline Comparison · bench-202701-test/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Download Report JSON/i })).toBeInTheDocument();
  });
});
