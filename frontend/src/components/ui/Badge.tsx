import React from "react";

export type BadgeTone = "neutral" | "cyan" | "amber" | "success" | "danger";

interface BadgeProps {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-bg-elevated text-text-secondary border-border-strong",
  cyan: "bg-[#22d3ee]/15 text-[#22d3ee] border-[#22d3ee]/45",
  amber: "bg-[#f59e0b]/15 text-[#fbbf24] border-[#f59e0b]/45",
  success: "bg-[#10b981]/15 text-[#34d399] border-[#10b981]/45",
  danger: "bg-[#dc2626]/20 text-[#ef4444] border-[#dc2626]/65",
};

export const Badge: React.FC<BadgeProps> = ({ children, tone = "neutral", className = "" }) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
};
