import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Eye,
  FileSearch,
  GitMerge,
  Scale,
  UserCheck,
} from "lucide-react";

import { EchoLogo } from "@/components/EchoLogo";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SHOWCASE_TIMELINE } from "@/data/syntheticShowcase";
import { TimeMachineTimeline } from "@/features/timeline/TimeMachineTimeline";

const PROBLEM_TRANSFORMS = [
  {
    step: "01",
    channel: "Video Feed",
    format: "Original Clip",
    desc: "Scheduled maintenance breaker trip at Bay-4 (420 customers).",
    isolatedView: "Authentic video — classified benign; no context tracked.",
    mosaicView: "Anchored as V01 earliest observed video baseline with Grid Operations attribution.",
  },
  {
    step: "02",
    channel: "Video Repost",
    format: "Cropped / Re-encoded",
    desc: "Trimmed clip drops original grid bulletin reference.",
    isolatedView: "No tamper artifacts — misses lineage back to Bay-4.",
    mosaicView: "Linked to V01 via frame pHash (0.91) and spatial descriptor similarity.",
  },
  {
    step: "03",
    channel: "Social Post",
    format: "Screenshot + Caption",
    desc: "Location shifts to Sector-9; impact escalates to 140,000.",
    isolatedView: "Headline looks alarming; media detector sees unedited video frame.",
    mosaicView: "Flags 3 structured claim mutations (location, quantity, event class).",
  },
  {
    step: "04",
    channel: "Messaging",
    format: "Forwarded Voice Note",
    desc: "Audio claim alleges sabotage and emergency evacuation.",
    isolatedView: "Audio-only file lacks visual provenance; unverified.",
    mosaicView: "Correlated via spectral profile and Sector-9 sabotage narrative escalation.",
  },
  {
    step: "05",
    channel: "Official Feed",
    format: "Correction Bulletin",
    desc: "Utility authority refutes explosion; confirms maintenance.",
    isolatedView: "Processed separately as unrelated text statement.",
    mosaicView: "Attached as CONTRADICTS counter-evidence node on INC-0001.",
  },
];

const LIFECYCLE_STEPS = [
  { num: "01", title: "Observe", icon: Eye, arch: "SENTINEL + Feed Adapters", desc: "Continuously normalizes simulated social, messaging, and video events." },
  { num: "02", title: "Correlate", icon: GitMerge, arch: "MOSAIC Media & Claim", desc: "Matches perceptual hashes, frame fingerprints, and structured claim fields." },
  { num: "03", title: "Investigate", icon: FileSearch, arch: "LangGraph Planner", desc: "Selects high-utility forensic tools and searches for counter-evidence." },
  { num: "04", title: "Reconstruct", icon: Activity, arch: "NetworkX Evidence Graph", desc: "Connects media, mutations, and evidence without merging on weak signals." },
  { num: "05", title: "Review", icon: UserCheck, arch: "Dual Human Queues", desc: "Surfaces uncertainty and evidence provenance for investigator sign-off." },
];

const RESPONSIBLE_PILLARS = [
  {
    title: "Supporting & Contradicting Evidence",
    desc: "Every finding tracks evidence direction (SUPPORTS, CONTRADICTS, NEUTRAL, UNKNOWN) instead of collapsing signals into one opaque score.",
  },
  {
    title: "Explicit Uncertainty",
    desc: "Missing EXIF metadata or isolated observations increase recorded uncertainty rather than being treated as proof of manipulation.",
  },
  {
    title: "Human Review, Never Auto-Censorship",
    desc: "Investigators inspect evidence and record accept, reject, or inconclusive decisions. ECHOINTEL never enforces automated takedowns.",
  },
  {
    title: "Traceable & Provenance-Aware",
    desc: "Every LangGraph tool invocation, input, output, and timestamp is logged, distinguishing earliest observed media from real-world origin.",
  },
];

const RESEARCH_PIPELINES = [
  {
    name: "1. Individual Detector",
    scope: "Isolated media or text classifier",
    limitation: "Misses authentic media paired with misleading captions and cross-post mutations.",
  },
  {
    name: "2. Fixed Multimodal Pipeline",
    scope: "Static media + claim extraction",
    limitation: "Runs fixed checks on every post regardless of modality or missing evidence.",
  },
  {
    name: "3. Fixed Multi-Agent Investigation",
    scope: "Unconditional execution of all agents",
    limitation: "Higher tool-call cost and latency on simple or single-modality observations.",
  },
  {
    name: "4. Adaptive MOSAIC Investigation",
    scope: "Utility-guided LangGraph + Counter-Evidence",
    limitation: "Research target: higher lineage & mutation accuracy with lower tool-call overhead.",
  },
];

const EVAL_DIMENSIONS = [
  "Precision",
  "Recall",
  "F1 Score",
  "False-Positive Rate",
  "Media Lineage Retrieval (P@K / R@K)",
  "Claim Mutation Field Accuracy",
  "Investigation Latency (ms)",
  "Tool-Call Efficiency",
  "Evidence Traceability",
];

export const ProblemSection: React.FC = () => {
  const [activeIdx, setActiveIdx] = useState(2);
  const current = PROBLEM_TRANSFORMS[activeIdx];

  return (
    <section id="platform" className="border-t border-border-subtle py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#ef4444]">
              01 / THE FRAGMENTATION GAP
            </div>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-text-primary sm:text-4xl">
              One incident. Multiple versions. Fragmented evidence.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-text-secondary">
              Disinformation moves across social feeds, messaging channels, video clips, screenshots,
              audio notes, and re-captioned media. Select any stage below to compare isolated
              detection against incident-level reconstruction.
            </p>
          </div>
          <Badge tone="amber">Synthetic Demonstration Scenario</Badge>
        </div>

        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {PROBLEM_TRANSFORMS.map((item, idx) => (
            <button
              key={item.step}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`flex flex-col justify-between rounded border p-4 text-left transition-colors ${
                idx === activeIdx
                  ? "border-accent-cyan bg-bg-surface"
                  : "border-border-subtle bg-bg-secondary hover:border-border-strong"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono-data text-xs font-bold text-accent-cyan">
                    {item.step}
                  </span>
                  <span className="text-[11px] font-semibold uppercase text-text-muted">
                    {item.channel}
                  </span>
                </div>
                <h3 className="mt-2 text-xs font-bold uppercase tracking-wider text-white">{item.format}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">{item.desc}</p>
              </div>
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-4 rounded border border-border-strong bg-bg-secondary p-4 md:grid-cols-2">
          <div className="rounded border border-border-subtle bg-bg-primary p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
              Conventional Item-by-Item Detector ({current.step} · {current.format})
            </div>
            <p className="mt-1.5 text-sm text-text-secondary">{current.isolatedView}</p>
          </div>
          <div className="rounded border border-[#22d3ee]/40 bg-[#22d3ee]/10 p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#22d3ee]">
              ECHOINTEL MOSAIC Reconstruction
            </div>
            <p className="mt-1.5 text-sm text-white">{current.mosaicView}</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export const SolutionSection: React.FC = () => (
  <section className="border-t border-border-subtle bg-bg-secondary/30 py-20">
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#ef4444]">
            02 / INVESTIGATION LIFECYCLE
          </div>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-text-primary sm:text-4xl">
            Investigate the incident, not just the content.
          </h2>
          <p className="mt-3 text-base text-text-secondary">
            Every phase in ECHOINTEL corresponds directly to implemented backend modules and auditable
            database records.
          </p>
        </div>
        <Link to="/console">
          <Button variant="secondary" size="sm">
            Inspect Live Pipeline
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-5">
        {LIFECYCLE_STEPS.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.num} className="cyber-dossier rounded p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono-data text-xs font-bold text-[#ef4444]">{s.num}</span>
                <Icon className="h-4 w-4 text-[#22d3ee]" />
              </div>
              <h3 className="mt-3 text-sm font-bold uppercase tracking-wider text-white">{s.title}</h3>
              <div className="mt-1 text-xs font-semibold text-[#34d399]">{s.arch}</div>
              <p className="mt-2 text-xs leading-relaxed text-text-secondary">{s.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  </section>
);

export const TimeMachineShowcase: React.FC = () => (
  <section id="time-machine" className="border-t border-border-subtle py-20">
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#ef4444]">
            04 / DISINFORMATION TIME MACHINE
          </div>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-text-primary sm:text-4xl">
            See how the narrative evolved.
          </h2>
          <p className="mt-3 text-base text-text-secondary">
            Track observed media variants and structured claim mutations chronologically without
            claiming unverified real-world origin.
          </p>
        </div>
        <Link to="/console?tab=time-machine">
          <Button variant="primary" size="md">
            Explore investigation
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      <div className="cyber-dossier mt-8 rounded p-5">
        <TimeMachineTimeline timeline={SHOWCASE_TIMELINE} />
      </div>
    </div>
  </section>
);

export const ResponsibleSection: React.FC = () => (
  <section className="border-t border-border-subtle py-20">
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#ef4444]">
          06 / RESPONSIBLE INTELLIGENCE
        </div>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-text-primary sm:text-4xl">
          Evidence before conclusions.
        </h2>
        <p className="mt-3 text-base text-text-secondary">
          Model outputs serve as investigative signals for human analysts, never as autonomous
          arbiters of truth.
        </p>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        {RESPONSIBLE_PILLARS.map((p) => (
          <div key={p.title} className="cyber-dossier rounded p-5">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white">
              <Scale className="h-4 w-4 text-[#22d3ee]" />
              {p.title}
            </div>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">{p.desc}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);

export const ResearchSection: React.FC = () => (
  <section id="research" className="border-t border-border-subtle bg-bg-secondary/40 py-20">
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#ef4444]">
            07 / EXPERIMENTAL EVALUATION PROTOCOL
          </div>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-text-primary sm:text-4xl">
            Built to be evaluated, not just demonstrated.
          </h2>
          <p className="mt-3 text-base text-text-secondary">
            ECHOINTEL evaluates adaptive MOSAIC investigation against three progressively capable
            baselines using incident-family splits to prevent data leakage. Execute live synthetic
            benchmarks directly inside the console.
          </p>
        </div>
        <Link to="/console?tab=benchmark">
          <Button variant="primary" size="sm">
            Run Live Benchmark in Console
          </Button>
        </Link>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {RESEARCH_PIPELINES.map((pipe) => (
          <div key={pipe.name} className="cyber-dossier rounded p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-white">{pipe.name}</div>
            <div className="mt-1 text-xs font-semibold text-[#22d3ee]">{pipe.scope}</div>
            <p className="mt-2.5 text-xs leading-relaxed text-text-secondary">{pipe.limitation}</p>
          </div>
        ))}
      </div>

      <div className="cyber-dossier mt-6 rounded p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-white">
            Proposed Evaluation Dimensions (Measured Live on Execution)
          </div>
          <Badge tone="success">Zero Fabricated Metrics</Badge>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {EVAL_DIMENSIONS.map((dim) => (
            <span
              key={dim}
              className="rounded border border-border-subtle bg-bg-primary px-3 py-1 text-xs text-text-secondary"
            >
              {dim}
            </span>
          ))}
        </div>
      </div>
    </div>
  </section>
);

export const FinalCtaAndFooter: React.FC = () => (
  <>
    <section className="border-t border-border-subtle py-20">
      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-text-primary sm:text-4xl">
          Move beyond isolated detection.
        </h2>
        <p className="mt-3 text-base text-text-secondary">
          Connect the evidence. Understand the evolution. Support better investigations.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link to="/console">
            <Button variant="primary" size="md">
              Enter ECHOINTEL
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link to="/docs">
            <Button variant="secondary" size="md">
              Read Technical Docs
            </Button>
          </Link>
        </div>
      </div>
    </section>

    <footer className="border-t border-border-subtle bg-bg-secondary py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <EchoLogo />
            <p className="mt-3 max-w-md text-xs leading-relaxed text-text-secondary">
              ECHOINTEL — An Autonomous Multimodal Intelligence System for Reconstructing Evolving
              Deepfake and Disinformation Campaigns. Developed as a research platform for the
              Shaastra 2027 / IIT Madras ISR Innovation Hackathon.
            </p>
            <p className="mt-2 text-xs text-text-muted">
              Operates strictly on simulated feeds and organizer-authorized sandbox data. No live
              social scraping; no automated censorship.
            </p>
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-text-primary">
              Platform
            </div>
            <ul className="mt-3 space-y-2 text-xs text-text-secondary">
              <li><a href="/#platform" className="hover:text-text-primary">Problem &amp; Solution</a></li>
              <li><a href="/#mosaic" className="hover:text-text-primary">MOSAIC Methodology</a></li>
              <li><a href="/#time-machine" className="hover:text-text-primary">Time Machine</a></li>
              <li><Link to="/console" className="hover:text-text-primary">Investigator Console</Link></li>
            </ul>
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-text-primary">
              Research &amp; Governance
            </div>
            <ul className="mt-3 space-y-2 text-xs text-text-secondary">
              <li><a href="/#research" className="hover:text-text-primary">Evaluation Protocol</a></li>
              <li><Link to="/docs" className="hover:text-text-primary">Architecture &amp; APIs</Link></li>
              <li><Link to="/docs#responsible-ai" className="hover:text-text-primary">Responsible AI Safeguards</Link></li>
              <li><Link to="/docs#licenses" className="hover:text-text-primary">Open-Source Licenses</Link></li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  </>
);
