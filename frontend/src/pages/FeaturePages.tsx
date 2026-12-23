import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { MosaicSection } from "@/components/landing/MosaicSection";
import { LivePreviewSection } from "@/components/landing/LivePreviewSection";
import {
  ProblemSection,
  ResearchSection,
  ResponsibleSection,
  SolutionSection,
  TimeMachineShowcase,
} from "@/components/landing/LandingSections";
import { Button } from "@/components/ui/Button";
import { PlatformShell } from "@/layouts/PlatformShell";

const PageFooterNav: React.FC<{
  prev?: { label: string; to: string };
  next?: { label: string; to: string };
}> = ({ prev, next }) => (
  <div className="border-t border-border-subtle bg-bg-secondary/40 px-6 py-6 sm:px-10">
    <div className="flex flex-wrap items-center justify-between gap-3">
      {prev ? (
        <Link to={prev.to}>
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            {prev.label}
          </Button>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link to={next.to}>
          <Button variant="primary" size="sm">
            {next.label}
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      )}
    </div>
  </div>
);

export const PlatformFeaturePage: React.FC = () => (
  <PlatformShell>
    <ProblemSection />
    <SolutionSection />
    <PageFooterNav
      prev={{ label: "HOME OVERVIEW", to: "/" }}
      next={{ label: "MOSAIC METHODOLOGY", to: "/mosaic" }}
    />
  </PlatformShell>
);

export const MosaicFeaturePage: React.FC = () => (
  <PlatformShell>
    <MosaicSection />
    <PageFooterNav
      prev={{ label: "PROBLEM & LIFECYCLE", to: "/platform" }}
      next={{ label: "TIME MACHINE", to: "/time-machine" }}
    />
  </PlatformShell>
);

export const TimeMachineFeaturePage: React.FC = () => (
  <PlatformShell>
    <TimeMachineShowcase />
    <PageFooterNav
      prev={{ label: "MOSAIC METHODOLOGY", to: "/mosaic" }}
      next={{ label: "LIVE PLATFORM PREVIEW", to: "/preview" }}
    />
  </PlatformShell>
);

export const LivePreviewFeaturePage: React.FC = () => (
  <PlatformShell>
    <LivePreviewSection />
    <PageFooterNav
      prev={{ label: "TIME MACHINE", to: "/time-machine" }}
      next={{ label: "RESPONSIBLE INTELLIGENCE", to: "/responsible-ai" }}
    />
  </PlatformShell>
);

export const ResponsibleAiFeaturePage: React.FC = () => (
  <PlatformShell>
    <ResponsibleSection />
    <PageFooterNav
      prev={{ label: "LIVE PLATFORM PREVIEW", to: "/preview" }}
      next={{ label: "RESEARCH & BENCHMARKS", to: "/research" }}
    />
  </PlatformShell>
);

export const ResearchFeaturePage: React.FC = () => (
  <PlatformShell>
    <ResearchSection />
    <PageFooterNav
      prev={{ label: "RESPONSIBLE INTELLIGENCE", to: "/responsible-ai" }}
      next={{ label: "OPEN SOC CONSOLE", to: "/console" }}
    />
  </PlatformShell>
);
