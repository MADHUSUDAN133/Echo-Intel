import React from "react";

export type BadgeTone = "neutral" | "cyan" | "amber" | "success" | "danger";

interface BadgeProps {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-bg-elevated text-text-secondary border-border-strong",
  cyan: "bg-[#dc2626]/15 text-[#ef4444] border-[#dc2626]/60",
  amber: "bg-white/10 text-white border-white/40",
  success: "bg-white text-black border-white font-bold",
  danger: "bg-[#dc2626] text-white border-[#dc2626] font-bold",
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
