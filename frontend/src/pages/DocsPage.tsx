import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Cpu, FileCode2, Layers, Scale, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { PlatformShell } from "@/layouts/PlatformShell";

const LICENSES = [
  { pkg: "FastAPI / Pydantic / SQLAlchemy", license: "MIT", role: "API & relational persistence" },
  { pkg: "LangGraph / LangChain Core", license: "MIT", role: "7-agent stateful investigation graph" },
  { pkg: "PyTorch / Hugging Face Transformers / Sentence-Transformers", license: "BSD / Apache-2.0", role: "Optional local embeddings & vision" },
  { pkg: "OpenCV / Pillow / imagehash / FAISS / NetworkX", license: "Apache-2.0 / BSD / MIT", role: "Media forensics, similarity retrieval, incident graph" },
  { pkg: "librosa / soundfile", license: "ISC / BSD-3-Clause", role: "Audio spectral fingerprinting" },
  { pkg: "React / Vite / Tailwind CSS / React Flow / Recharts / Framer Motion / Lucide", license: "MIT", role: "Investigator console & evidence visualization" },
];

const API_ENDPOINTS = [
  { method: "POST", path: "/api/feeds/simulate", desc: "Generate & ingest deterministic synthetic multi-channel scenarios" },
  { method: "POST", path: "/api/feeds/ingest", desc: "Ingest normalized events from simulated or organizer sandbox adapters" },
  { method: "GET", path: "/api/incidents/{id}/graph", desc: "Return NetworkX-assembled nodes & edges for React Flow" },
  { method: "GET", path: "/api/incidents/{id}/timeline", desc: "Return Disinformation Time Machine chronological versions & mutations" },
  { method: "GET", path: "/api/investigations/{id}/trace", desc: "Inspect step-by-step LangGraph agent & tool execution trace" },
  { method: "POST", path: "/api/review/{incident_id}", desc: "Persist human investigator decision (accept / reject / inconclusive)" },
  { method: "POST", path: "/api/benchmarks/run", desc: "Execute live synthetic baseline & ablation suite and store JSON/MD report" },
];

export const DocsPage: React.FC = () => {
  return (
    <PlatformShell>
      <div className="px-6 py-10 sm:px-10 lg:px-12">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-6">
          <div>
            <Badge tone="cyan">TECHNICAL WHITEPAPER &amp; API SPECIFICATION</Badge>
            <h1 className="mt-3 text-3xl font-bold uppercase tracking-tight text-white">
              ECHOINTEL TECHNICAL DOCUMENTATION
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-text-secondary">
              Architecture, MOSAIC methodology, REST &amp; WebSocket APIs, RTX 4050 hardware
              guardrails, responsible intelligence charter, and open-source licensing.
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/console?tab=health">
              <Button variant="secondary" size="sm">
                SYSTEM DIAGNOSTICS
              </Button>
            </Link>
            <Link to="/console">
              <Button variant="primary" size="sm">
                LAUNCH CONSOLE
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <a href="#arch" className="rounded border border-border-subtle bg-bg-secondary px-3 py-1 font-bold uppercase text-white hover:border-[#dc2626]">1. ARCHITECTURE</a>
          <a href="#api-ref" className="rounded border border-border-subtle bg-bg-secondary px-3 py-1 font-bold uppercase text-[#22d3ee] hover:border-[#22d3ee]">2. API REFERENCE</a>
          <a href="#hardware" className="rounded border border-border-subtle bg-bg-secondary px-3 py-1 font-bold uppercase text-[#34d399] hover:border-[#10b981]">3. HARDWARE GUARDRAILS</a>
          <a href="#responsible-ai" className="rounded border border-border-subtle bg-bg-secondary px-3 py-1 font-bold uppercase text-[#fbbf24] hover:border-[#fbbf24]">4. RESPONSIBLE AI</a>
          <a href="#licenses" className="rounded border border-border-subtle bg-bg-secondary px-3 py-1 font-bold uppercase text-[#ef4444] hover:border-[#dc2626]">5. LICENSES</a>
        </div>

        <div className="mt-8 space-y-6">
          <Panel
            header={
              <span id="arch" className="flex items-center gap-2 uppercase tracking-wider scroll-mt-24">
                <Layers className="h-4 w-4 text-[#ef4444]" />
                1. SYSTEM ARCHITECTURE &amp; 7-AGENT LANGGRAPH PIPELINE
              </span>
            }
          >
            <p className="text-sm leading-relaxed text-text-secondary">
              ECHOINTEL ingests normalized simulated or organizer-sandbox events through replaceable
              feed adapters (<code>SimulatedSocialAdapter</code>, <code>SimulatedMessagingAdapter</code>,{" "}
              <code>SimulatedVideoAdapter</code>, <code>OrganizerSandboxAdapter</code>). Each queued
              event executes a compiled 7-node LangGraph state machine:
            </p>
            <ul className="mt-4 grid gap-2.5 text-xs text-text-secondary sm:grid-cols-2">
              <li className="rounded border border-border-subtle bg-bg-primary p-3">
                <strong className="text-[#ef4444]">1. SENTINEL:</strong> Normalizes incoming feed metadata and initializes investigation state.
              </li>
              <li className="rounded border border-border-subtle bg-bg-primary p-3">
                <strong className="text-[#22d3ee]">2. INVESTIGATION PLANNER:</strong> Utility-per-cost action selector with explicit budget &amp; step stopping criteria.
              </li>
              <li className="rounded border border-border-subtle bg-bg-primary p-3">
                <strong className="text-[#34d399]">3. MEDIA INVESTIGATOR:</strong> Perceptual hashing (pHash/dHash), ELA residuals, selective video keyframe sampling, audio spectra.
              </li>
              <li className="rounded border border-border-subtle bg-bg-primary p-3">
                <strong className="text-[#fbbf24]">4. NARRATIVE INVESTIGATOR:</strong> Structured JSON claim extraction (subject, action, location, date, time, quantity).
              </li>
              <li className="rounded border border-border-subtle bg-bg-primary p-3">
                <strong className="text-[#22d3ee]">5. CORRELATION INVESTIGATOR:</strong> Conservative multi-signal incident matching; refuses single-weak-signal merges.
              </li>
              <li className="rounded border border-border-subtle bg-bg-primary p-3">
                <strong className="text-[#fbbf24]">6. COUNTER-EVIDENCE INVESTIGATOR:</strong> Searches incident claims &amp; bulletins for contradicting evidence.
              </li>
              <li className="rounded border border-border-subtle bg-bg-primary p-3 sm:col-span-2">
                <strong className="text-[#ef4444]">7. VERDICT &amp; PRIORITY AGENT:</strong> Produces independent media &amp; claim/context assessments with explicit uncertainty and dual-queue prioritization.
              </li>
            </ul>
          </Panel>

          <Panel
            header={
              <span id="api-ref" className="flex items-center gap-2 uppercase tracking-wider scroll-mt-24">
                <FileCode2 className="h-4 w-4 text-[#ef4444]" />
                2. CORE BACKEND API SURFACE
              </span>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-subtle text-[11px] uppercase text-text-muted">
                  <tr>
                    <th className="py-2 pr-4">METHOD</th>
                    <th className="py-2 pr-4">ENDPOINT</th>
                    <th className="py-2">CAPABILITY</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {API_ENDPOINTS.map((ep) => (
                    <tr key={ep.path}>
                      <td className="py-2.5 pr-4">
                        <Badge tone={ep.method === "POST" ? "danger" : "neutral"}>{ep.method}</Badge>
                      </td>
                      <td className="py-2.5 pr-4 font-bold text-white">{ep.path}</td>
                      <td className="py-2.5 text-text-secondary">{ep.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel
            header={
              <span id="hardware" className="flex items-center gap-2 uppercase tracking-wider scroll-mt-24">
                <Cpu className="h-4 w-4 text-[#ef4444]" />
                3. HARDWARE OPTIMIZATION (RTX 4050 6GB VRAM TARGET)
              </span>
            }
          >
            <p className="text-sm leading-relaxed text-text-secondary">
              Local ML models are lazy-loaded behind a GPU concurrency semaphore (
              <code>MAX_GPU_CONCURRENCY=1</code>) with automatic CPU and deterministic heuristic
              fallbacks when offline or when optional weights are absent. Video assets use selective
              uniform frame sampling rather than dense frame decoding.
            </p>
          </Panel>

          <Panel
            header={
              <span id="responsible-ai" className="flex items-center gap-2 uppercase tracking-wider scroll-mt-24">
                <Scale className="h-4 w-4 text-[#ef4444]" />
                4. RESPONSIBLE INTELLIGENCE &amp; HACKATHON SAFEGUARDS
              </span>
            }
          >
            <div className="space-y-3 text-sm leading-relaxed text-text-secondary">
              <div className="flex flex-wrap gap-2">
                <Badge tone="success">NO LIVE SCRAPING</Badge>
                <Badge tone="success">NO AUTOMATED CENSORSHIP</Badge>
                <Badge tone="amber">MISSING METADATA != PROOF</Badge>
                <Badge tone="danger">HUMAN REVIEW PRESERVED</Badge>
              </div>
              <p>
                ECHOINTEL operates solely on simulated feeds and organizer-authorized sandbox data.
                Earliest observed timestamps are strictly distinguished from real-world origin.
                Uncalibrated heuristic outputs report <code>reliability = null</code> and{" "}
                <code>brier_score = null</code> rather than inventing probabilities.
              </p>
            </div>
          </Panel>

          <Panel
            header={
              <span id="licenses" className="flex items-center gap-2 uppercase tracking-wider scroll-mt-24">
                <ShieldCheck className="h-4 w-4 text-[#ef4444]" />
                5. OPEN-SOURCE DEPENDENCIES &amp; LICENSES
              </span>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-subtle text-[11px] uppercase text-text-muted">
                  <tr>
                    <th className="py-2 pr-4">STACK COMPONENT</th>
                    <th className="py-2 pr-4">LICENSE</th>
                    <th className="py-2">ROLE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {LICENSES.map((item) => (
                    <tr key={item.pkg}>
                      <td className="py-2.5 pr-4 font-bold text-white">{item.pkg}</td>
                      <td className="py-2.5 pr-4 font-bold text-[#ef4444]">{item.license}</td>
                      <td className="py-2.5 text-text-secondary">{item.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </PlatformShell>
  );
};
