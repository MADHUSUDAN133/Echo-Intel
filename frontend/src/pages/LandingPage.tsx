import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Clock,
  Eye,
  GitBranch,
  Layers,
  Scale,
  ShieldCheck,
  Terminal,
} from "lucide-react";

import heroForensicsImg from "@/assets/hero-forensics.jpg";
import modConsoleImg from "@/assets/mod-console.jpg";
import modDocsImg from "@/assets/mod-docs.jpg";
import modLifecycleImg from "@/assets/mod-lifecycle.jpg";
import modMosaicImg from "@/assets/mod-mosaic.jpg";
import modPreviewImg from "@/assets/mod-preview.jpg";
import modResearchImg from "@/assets/mod-research.jpg";
import modResponsibleImg from "@/assets/mod-responsible.jpg";
import modTimeMachineImg from "@/assets/mod-timemachine.jpg";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PlatformShell } from "@/layouts/PlatformShell";

interface FeatureModule {
  num: string;
  tag: string;
  title: string;
  desc: string;
  to: string;
  icon: React.FC<{ className?: string }>;
  accentHex: string;
  imageSrc: string;
  imageAlt: string;
}

const FEATURE_PAGES: FeatureModule[] = [
  {
    num: "01",
    tag: "PIPELINE",
    title: "PROBLEM & LIFECYCLE",
    desc: "Compare isolated file classification against ECHOINTEL's 5-stage incident investigation pipeline.",
    to: "/platform",
    icon: Layers,
    accentHex: "#22d3ee",
    imageSrc: modLifecycleImg,
    imageAlt: "Fragmented multimodal feeds converging through 5-stage investigation pipeline",
  },
  {
    num: "02",
    tag: "CORE ENGINE",
    title: "MOSAIC METHODOLOGY",
    desc: "Inspect Cross-Modal Media Lineage, Narrative Mutation Detection, Adaptive Planning, and Incident Graphs.",
    to: "/mosaic",
    icon: GitBranch,
    accentHex: "#10b981",
    imageSrc: modMosaicImg,
    imageAlt: "MOSAIC perceptual hashing, claim diffing, planner budget, and graph correlation matrix",
  },
  {
    num: "03",
    tag: "CHRONOLOGY",
    title: "DISINFORMATION TIME MACHINE",
    desc: "Chronologically trace media variants and structured field mutations without overclaiming origin.",
    to: "/time-machine",
    icon: Clock,
    accentHex: "#f59e0b",
    imageSrc: modTimeMachineImg,
    imageAlt: "Chronological version evolution timeline showing V01 baseline to V05 counter-evidence",
  },
  {
    num: "04",
    tag: "INTERACTIVE",
    title: "LIVE PLATFORM PREVIEW",
    desc: "Interact directly with the React Flow Evidence Graph, LangGraph Trace, and Dual Verdict engine.",
    to: "/preview",
    icon: Eye,
    accentHex: "#38bdf8",
    imageSrc: modPreviewImg,
    imageAlt: "Interactive MOSAIC Evidence Graph canvas preview connecting posts, media, and verdicts",
  },
  {
    num: "05",
    tag: "SAFEGUARDS",
    title: "RESPONSIBLE INTELLIGENCE",
    desc: "Explore explicit uncertainty, counter-evidence requirements, and human-in-the-loop review safeguards.",
    to: "/responsible-ai",
    icon: Scale,
    accentHex: "#a78bfa",
    imageSrc: modResponsibleImg,
    imageAlt: "Balanced supporting vs contradicting evidence scale with human review shield",
  },
  {
    num: "06",
    tag: "EVALUATION",
    title: "RESEARCH & BENCHMARKS",
    desc: "Examine baseline comparisons across 4 architectures and family-grouped evaluation protocols.",
    to: "/research",
    icon: BarChart3,
    accentHex: "#ef4444",
    imageSrc: modResearchImg,
    imageAlt: "Comparative F1 and recall benchmark bars across four investigation architectures",
  },
  {
    num: "07",
    tag: "ARCHITECTURE",
    title: "TECHNICAL DOCUMENTATION",
    desc: "Review REST/WebSocket APIs, 7-agent LangGraph topology, RTX 4050 VRAM guardrails, and licenses.",
    to: "/docs",
    icon: BookOpen,
    accentHex: "#22d3ee",
    imageSrc: modDocsImg,
    imageAlt: "ECHOINTEL REST endpoints and 7-agent LangGraph architecture blueprint",
  },
  {
    num: "08",
    tag: "WORKSPACE",
    title: "SOC INVESTIGATOR CONSOLE",
    desc: "Operate the live 9-view command center with feed simulation, triage queues, and trace audits.",
    to: "/console",
    icon: Terminal,
    accentHex: "#10b981",
    imageSrc: modConsoleImg,
    imageAlt: "SOC Investigator Console telemetry KPIs, bar charts, and triage queue panels",
  },
];

export const LandingPage: React.FC = () => {
  return (
    <PlatformShell>
      {/* Full-Width Hero Spread Across Remaining Workspace */}
      <section className="border-b border-border-subtle bg-black px-6 py-12 sm:px-10 lg:px-12 lg:py-16">
        <div className="grid items-center gap-10 xl:grid-cols-12">
          <div className="xl:col-span-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge tone="danger">AUTONOMOUS MULTIMODAL INTELLIGENCE</Badge>
              <Badge tone="cyan">MOSAIC METHODOLOGY</Badge>
            </div>

            <h1 className="mt-5 border-l-4 border-[#dc2626] pl-5 text-3xl font-bold uppercase leading-[1.15] tracking-wide text-white sm:text-4xl lg:text-[42px]">
              DISINFORMATION DOESN&apos;T TRAVEL ALONE. NEITHER SHOULD ITS INVESTIGATION.
            </h1>

            <p className="mt-5 text-base leading-relaxed text-text-secondary sm:text-lg">
              ECHOINTEL is an autonomous multimodal intelligence platform that connects transformed
              video, audio, screenshots, and evolving narrative claims into an auditable evidence
              graph — reconstructing disinformation campaigns across simulated information feeds.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/console">
                <Button variant="primary" size="md">
                  LAUNCH INVESTIGATOR CONSOLE
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/mosaic">
                <Button variant="secondary" size="md">
                  EXPLORE MOSAIC
                </Button>
              </Link>
              <Link to="/preview">
                <Button variant="ghost" size="md">
                  LIVE PREVIEW
                </Button>
              </Link>
            </div>

            <div className="mt-8 grid gap-4 border-t border-border-subtle pt-6 sm:grid-cols-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#22d3ee]">
                  MEDIA LINEAGE
                </div>
                <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                  Perceptual hashing, ELA compression checks, and frame matching across cropped variants.
                </p>
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#fbbf24]">
                  CLAIM MUTATION
                </div>
                <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                  Field-level diffing across location, date, quantity, subject, and attribution.
                </p>
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#34d399]">
                  7-AGENT TRACE
                </div>
                <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                  LangGraph utility-guided planning with counter-evidence lookup and human review.
                </p>
              </div>
            </div>
          </div>

          {/* Relatable Digital Forensics Hero Visual */}
          <div className="xl:col-span-6">
            <div className="cyber-dossier overflow-hidden rounded shadow-2xl">
              <div className="flex items-center justify-between border-b border-border-subtle bg-bg-surface px-4 py-2.5">
                <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white">
                  <ShieldCheck className="h-4 w-4 text-[#dc2626]" />
                  MULTIMODAL INCIDENT NEXUS · CORRELATION ARCHITECTURE
                </span>
                <Badge tone="danger">SYNTHETIC &amp; SANDBOX</Badge>
              </div>
              <div className="bg-black p-2">
                <img
                  src={heroForensicsImg}
                  alt="ECHOINTEL multimodal forensics correlation nexus linking video surveillance, audio forensics, geolocation intelligence, and verified dossier records"
                  className="w-full rounded object-cover"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 border-t border-border-subtle bg-bg-secondary p-3 sm:grid-cols-4">
                <Link
                  to="/mosaic"
                  className="rounded border border-border-subtle bg-black px-2.5 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-text-secondary hover:border-[#22d3ee] hover:text-white"
                >
                  01 · VIDEO &amp; IMAGE
                </Link>
                <Link
                  to="/mosaic"
                  className="rounded border border-border-subtle bg-black px-2.5 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-[#22d3ee] hover:border-[#22d3ee] hover:text-white"
                >
                  02 · AUDIO SPECTRA
                </Link>
                <Link
                  to="/time-machine"
                  className="rounded border border-border-subtle bg-black px-2.5 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-[#34d399] hover:border-[#10b981] hover:text-white"
                >
                  03 · TIME MACHINE
                </Link>
                <Link
                  to="/console"
                  className="rounded border border-[#dc2626] bg-[#dc2626]/15 px-2.5 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-[#ef4444] hover:bg-[#dc2626] hover:text-white"
                >
                  04 · OPEN DOSSIER
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Autonomous Infinitely Moving Feature Carousel (Every Feature Has Its Own Image) */}
      <section className="overflow-hidden py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 px-6 sm:px-10 lg:px-12">
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#ef4444]">
              PLATFORM MODULES · AUTONOMOUS CAPABILITY CAROUSEL
            </div>
            <h2 className="mt-1.5 text-2xl font-bold uppercase tracking-wide text-white">
              EXPLORE EACH CAPABILITY ON ITS DEDICATED PAGE
            </h2>
          </div>

          <Link to="/console">
            <Button variant="secondary" size="sm">
              ENTER FULL SOC WORKSPACE
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        <div className="relative mt-8 w-full overflow-hidden">
          <div
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-black to-transparent sm:w-20"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-black to-transparent sm:w-20"
            aria-hidden="true"
          />

          <div className="flex w-max gap-5 px-4 animate-echo-marquee">
            {[...FEATURE_PAGES, ...FEATURE_PAGES].map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <Link
                  key={`${feat.to}-${idx}`}
                  to={feat.to}
                  style={{ borderTopColor: feat.accentHex }}
                  className="cyber-dossier group flex w-[330px] shrink-0 flex-col justify-between overflow-hidden rounded border-t-2 transition-colors hover:border-white/60 sm:w-[370px]"
                >
                  <div>
                    {/* Dedicated Capability Image Inside Card */}
                    <div className="relative overflow-hidden border-b border-border-subtle bg-black">
                      <img
                        src={feat.imageSrc}
                        alt={feat.imageAlt}
                        className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="absolute left-3 top-3 flex items-center gap-2">
                        <span
                          className="rounded border border-white/20 bg-black/85 px-2 py-0.5 text-[10px] font-bold"
                          style={{ color: feat.accentHex }}
                        >
                          {feat.num}
                        </span>
                        <span className="rounded border border-white/15 bg-black/85 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-white">
                          {feat.tag}
                        </span>
                      </div>
                    </div>

                    <div className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                          {feat.title}
                        </h3>
                        <span style={{ color: feat.accentHex }}>
                          <Icon className="h-4 w-4 shrink-0" />
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-text-secondary">
                        {feat.desc}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-border-subtle px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                    <span className="text-[#ef4444] group-hover:underline">OPEN MODULE</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#ef4444] transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </PlatformShell>
  );
};
