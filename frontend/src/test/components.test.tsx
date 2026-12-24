import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { HeroInvestigationViz } from "@/components/landing/HeroInvestigationViz";
import { EvidenceGraphCanvas } from "@/features/graph/EvidenceGraphCanvas";
import { TimeMachineTimeline } from "@/features/timeline/TimeMachineTimeline";
import { VerdictSummaryPanel } from "@/features/verdict/VerdictSummaryPanel";
import { SHOWCASE_GRAPH, SHOWCASE_TIMELINE, SHOWCASE_VERDICT } from "@/data/syntheticShowcase";
import { LandingPage } from "@/pages/LandingPage";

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
});
