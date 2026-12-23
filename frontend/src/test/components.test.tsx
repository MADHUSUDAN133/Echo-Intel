import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { HeroInvestigationViz } from "@/components/landing/HeroInvestigationViz";
import { VerdictSummaryPanel } from "@/features/verdict/VerdictSummaryPanel";
import { SHOWCASE_VERDICT } from "@/data/syntheticShowcase";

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
});
