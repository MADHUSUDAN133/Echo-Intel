import React from "react";

interface MetricTileProps {
  label: string;
  value: string | number;
  detail?: string;
  accent?: "default" | "cyan" | "amber" | "success" | "danger";
}

const accentText: Record<NonNullable<MetricTileProps["accent"]>, string> = {
  default: "text-white",
  cyan: "text-[#22d3ee]",
  amber: "text-[#fbbf24]",
  success: "text-[#34d399]",
  danger: "text-[#ef4444]",
};

const accentBorder: Record<NonNullable<MetricTileProps["accent"]>, string> = {
  default: "border-t-white/45",
  cyan: "border-t-[#22d3ee]",
  amber: "border-t-[#f59e0b]",
  success: "border-t-[#10b981]",
  danger: "border-t-[#dc2626]",
};

export const MetricTile: React.FC<MetricTileProps> = ({
  label,
  value,
  detail,
  accent = "default",
}) => {
  return (
    <div
      className={`rounded border border-border-subtle border-t-2 ${accentBorder[accent]} bg-bg-secondary px-4 py-3.5 transition-colors hover:border-border-strong`}
    >
      <div className="text-[11px] font-bold uppercase tracking-widest text-text-muted">
        {label}
      </div>
      <div className={`mt-1.5 font-mono-data text-2xl font-bold ${accentText[accent]}`}>
        {value}
      </div>
      {detail && <div className="mt-1 text-xs text-text-secondary">{detail}</div>}
    </div>
  );
};
