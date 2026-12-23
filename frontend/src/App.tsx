import React, { Suspense, lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";

import { LandingPage } from "@/pages/LandingPage";
import { DocsPage } from "@/pages/DocsPage";
import {
  LivePreviewFeaturePage,
  MosaicFeaturePage,
  PlatformFeaturePage,
  ResearchFeaturePage,
  ResponsibleAiFeaturePage,
  TimeMachineFeaturePage,
} from "@/pages/FeaturePages";

const ConsolePage = lazy(() =>
  import("@/pages/ConsolePage").then((m) => ({ default: m.ConsolePage }))
);

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-bg-primary text-xs font-bold uppercase tracking-widest text-text-secondary">
            INITIALIZING ECHOINTEL WORKSPACE...
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/platform" element={<PlatformFeaturePage />} />
          <Route path="/mosaic" element={<MosaicFeaturePage />} />
          <Route path="/time-machine" element={<TimeMachineFeaturePage />} />
          <Route path="/preview" element={<LivePreviewFeaturePage />} />
          <Route path="/responsible-ai" element={<ResponsibleAiFeaturePage />} />
          <Route path="/research" element={<ResearchFeaturePage />} />
          <Route path="/docs" element={<DocsPage />} />
          <Route path="/console" element={<ConsolePage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};

export default App;
