import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileAudio,
  FileText,
  Image as ImageIcon,
  Pause,
  Play,
  ShieldAlert,
  Video,
} from "lucide-react";

import { Badge } from "@/components/ui/Badge";

interface HeroNode {
  id: string;
  version: string;
  format: "Video" | "Cropped Video" | "Screenshot" | "Audio" | "Official Text";
  title: string;
  timestamp: string;
  edgeType: string;
  relation: string;
  evidenceDirection: "SUPPORTS" | "CONTRADICTS" | "NEUTRAL";
  detail: string;
  x: number;
  y: number;
}

const HERO_NODES: HeroNode[] = [
  {
    id: "v1",
    version: "V01",
    format: "Video",
    title: "Maintenance Breaker Clip",
    timestamp: "08:15 UTC",
    edgeType: "OBSERVED_BEFORE",
    relation: "Earliest observed asset · Northbridge Bay-4 (420 customers)",
    evidenceDirection: "SUPPORTS",
    detail:
      "Original 640x360 video clip with consistent compression profile and Grid Operations Bulletin citation.",
    x: 18,
    y: 22,
  },
  {
    id: "v2",
    version: "V02",
    format: "Cropped Video",
    title: "Re-encoded Clip Variant",
    timestamp: "08:34 UTC",
    edgeType: "SIMILAR_TO",
    relation: "SIMILAR_TO V01 (frame pHash 0.91) · Source attribution dropped",
    evidenceDirection: "NEUTRAL",
    detail: "Cropped 480x270 derivative stripped of original bulletin reference.",
    x: 18,
    y: 76,
  },
  {
    id: "v3",
    version: "V03",
    format: "Screenshot",
    title: "Sector-9 Explosion Caption",
    timestamp: "09:03 UTC",
    edgeType: "MUTATES",
    relation: "MUTATES claim · Location -> Sector-9, Quantity -> 140,000",
    evidenceDirection: "CONTRADICTS",
    detail:
      "Perceptual hash links screenshot back to V01 while narrative mutates 3 structured claim fields.",
    x: 82,
    y: 19,
  },
  {
    id: "v4",
    version: "V04",
    format: "Audio",
    title: "Sabotage Voice Note",
    timestamp: "09:27 UTC",
    edgeType: "EXPRESSES",
    relation: "EXPRESSES escalated claim · Unverified acoustic origin",
    evidenceDirection: "CONTRADICTS",
    detail:
      "Messaging voice note repeats Sector-9 sabotage narrative; spectral fingerprint logged without overclaiming origin.",
    x: 82,
    y: 50,
  },
  {
    id: "v5",
    version: "V05",
    format: "Official Text",
    title: "Utility Counter-Bulletin",
    timestamp: "09:47 UTC",
    edgeType: "CONTRADICTS",
    relation: "CONTRADICTS escalated claims · Confirms 12-min maintenance trip",
    evidenceDirection: "SUPPORTS",
    detail:
      "Regional Grid Authority bulletin refutes explosion and confirms service restored at 08:22 UTC.",
    x: 82,
    y: 81,
  },
];

function FormatIcon({ format }: { format: HeroNode["format"] }) {
  if (format === "Video" || format === "Cropped Video") {
    return <Video className="h-3.5 w-3.5 text-white" />;
  }
  if (format === "Screenshot" || format === "Audio") {
    return format === "Screenshot" ? (
      <ImageIcon className="h-3.5 w-3.5 text-[#ef4444]" />
    ) : (
      <FileAudio className="h-3.5 w-3.5 text-[#ef4444]" />
    );
  }
  return <FileText className="h-3.5 w-3.5 text-white" />;
}

export const HeroInvestigationViz: React.FC = () => {
  const [selectedId, setSelectedId] = useState<string>("v3");
  const [autoPlay, setAutoPlay] = useState<boolean>(false);
  const activeNode = HERO_NODES.find((n) => n.id === selectedId) ?? HERO_NODES[2];

  useEffect(() => {
    if (!autoPlay) return;
    const timer = window.setInterval(() => {
      setSelectedId((prev) => {
        const idx = HERO_NODES.findIndex((n) => n.id === prev);
        return HERO_NODES[(idx + 1) % HERO_NODES.length].id;
      });
    }, 2400);
    return () => window.clearInterval(timer);
  }, [autoPlay]);

  return (
    <div className="cyber-dossier rounded shadow-xl">
      {/* Clean Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-bg-surface px-4 py-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#dc2626]" />
          <span className="text-xs font-bold uppercase tracking-widest text-white">
            DOSSIER INC-0001 · CORRELATION GRAPH
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoPlay((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-border-strong bg-black px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-text-secondary hover:border-[#dc2626] hover:text-white"
          >
            {autoPlay ? (
              <Pause className="h-3 w-3 text-[#dc2626]" />
            ) : (
              <Play className="h-3 w-3 text-[#dc2626]" />
            )}
            {autoPlay ? "PAUSE" : "REPLAY"}
          </button>
          <Badge tone="amber">SYNTHETIC DEMO</Badge>
        </div>
      </div>

      {/* Spacious Graph Canvas */}
      <div className="forensic-grid-bg p-5">
        <div className="relative h-[300px] w-full overflow-hidden rounded border border-border-strong bg-black">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {HERO_NODES.map((n) => {
              const isSelected = n.id === selectedId;
              const stroke =
                n.evidenceDirection === "CONTRADICTS"
                  ? "#dc2626"
                  : n.evidenceDirection === "SUPPORTS"
                  ? "#ffffff"
                  : "#737373";
              return (
                <line
                  key={n.id}
                  x1={n.x}
                  y1={n.y}
                  x2={50}
                  y2={50}
                  stroke={stroke}
                  strokeWidth={isSelected ? 0.9 : 0.35}
                  strokeOpacity={isSelected ? 1 : 0.4}
                  strokeDasharray={n.evidenceDirection === "CONTRADICTS" ? "1.6 1" : undefined}
                />
              );
            })}
          </svg>

          {/* Central Incident Anchor */}
          <div
            style={{ left: "50%", top: "50%", transform: "translate(-50%, -50%)" }}
            className="absolute z-10 w-40 rounded border-2 border-[#dc2626] bg-bg-surface px-3 py-2.5 text-center"
          >
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#ef4444]">
              INCIDENT
            </div>
            <div className="mt-0.5 text-sm font-bold uppercase text-white">SCN-GRID-01</div>
            <div className="mt-1 text-[10px] font-bold uppercase text-text-secondary">
              2 SUPPORT · <span className="text-[#ef4444]">2 CONTRADICT</span>
            </div>
          </div>

          {/* Interactive Content Nodes (Desktop/Tablet) */}
          <div className="hidden sm:block">
            {HERO_NODES.map((node) => {
              const isSelected = node.id === selectedId;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setSelectedId(node.id);
                  }}
                  style={{ left: `${node.x}%`, top: `${node.y}%`, transform: "translate(-50%, -50%)" }}
                  className={`absolute z-10 w-44 rounded border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                    isSelected
                      ? "border-[#dc2626] bg-bg-elevated"
                      : "border-border-strong bg-bg-surface/95 hover:border-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-text-secondary">
                      <FormatIcon format={node.format} />
                      {node.format}
                    </span>
                    <span className="text-[11px] font-bold text-[#ef4444]">{node.version}</span>
                  </div>
                  <div className="mt-1 truncate text-xs font-bold uppercase text-white">
                    {node.title}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile Node Buttons */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:hidden">
          {HERO_NODES.map((node) => (
            <button
              key={node.id}
              type="button"
              onClick={() => setSelectedId(node.id)}
              className={`rounded border px-2.5 py-2 text-left text-xs ${
                node.id === selectedId
                  ? "border-[#dc2626] bg-bg-elevated text-white"
                  : "border-border-subtle bg-bg-primary text-text-secondary"
              }`}
            >
              <div className="text-[10px] font-bold uppercase text-[#ef4444]">
                {node.version} · {node.format}
              </div>
              <div className="truncate font-bold uppercase">{node.title}</div>
            </button>
          ))}
        </div>

        {/* Single Clean Selected Node Readout */}
        <div className="mt-4 rounded border border-border-subtle bg-black p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#ef4444]">{activeNode.version}</span>
              <span className="text-xs font-bold uppercase tracking-wider text-white">
                {activeNode.title}
              </span>
              <span className="text-xs text-text-muted">{activeNode.timestamp}</span>
            </div>
            <Badge
              tone={
                activeNode.evidenceDirection === "CONTRADICTS"
                  ? "danger"
                  : activeNode.evidenceDirection === "SUPPORTS"
                  ? "success"
                  : "neutral"
              }
            >
              {activeNode.evidenceDirection === "CONTRADICTS" ? (
                <AlertTriangle className="h-3 w-3" />
              ) : (
                <CheckCircle2 className="h-3 w-3" />
              )}
              {activeNode.evidenceDirection}
            </Badge>
          </div>
          <p className="mt-2 text-xs font-bold text-[#ef4444]">{activeNode.relation}</p>
          <p className="mt-1 text-xs leading-relaxed text-text-secondary">{activeNode.detail}</p>
        </div>
      </div>
    </div>
  );
};
