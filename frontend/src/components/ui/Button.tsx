import React from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
}

const variantMap: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-[#dc2626] text-white hover:bg-[#ef4444] border border-[#dc2626] font-bold uppercase tracking-wider shadow-sm",
  secondary:
    "bg-white text-black hover:bg-[#e5e5e5] border border-white font-bold uppercase tracking-wider",
  ghost:
    "bg-transparent text-text-secondary hover:text-white hover:bg-bg-surface border border-border-subtle font-semibold uppercase tracking-wider",
  danger:
    "bg-[#dc2626]/20 text-[#ef4444] hover:bg-[#dc2626]/35 border border-[#dc2626] font-bold uppercase tracking-wider",
};

const sizeMap: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "px-3 py-1.5 text-[11px]",
  md: "px-5 py-2.5 text-xs",
};

export const Button: React.FC<ButtonProps> = ({
  variant = "secondary",
  size = "md",
  className = "",
  children,
  ...props
}) => {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] disabled:opacity-50 disabled:cursor-not-allowed ${variantMap[variant]} ${sizeMap[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};
