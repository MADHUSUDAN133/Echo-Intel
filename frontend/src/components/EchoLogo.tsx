import React from "react";

interface EchoLogoProps {
  size?: number;
  showWordmark?: boolean;
  theme?: "dark" | "light";
}

export const EchoLogo: React.FC<EchoLogoProps> = ({
  size = 28,
  showWordmark = true,
  theme = "dark",
}) => {
  const strokeMain = theme === "light" ? "#000000" : "#ffffff";
  const strokeSub = theme === "light" ? "#525252" : "#a3a3a3";
  const textClass = theme === "light" ? "text-black" : "text-white";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path d="M8 10L16 6L24 10V22L16 26L8 22V10Z" stroke={strokeMain} strokeWidth="1.7" />
        <path d="M8 10L16 16L24 10M16 16V26" stroke={strokeSub} strokeWidth="1.4" />
        <circle cx="16" cy="16" r="2.6" fill="#dc2626" />
        <circle cx="8" cy="10" r="1.8" fill={strokeMain} />
        <circle cx="24" cy="10" r="1.8" fill={strokeMain} />
        <circle cx="16" cy="26" r="1.8" fill="#dc2626" />
      </svg>
      {showWordmark && (
        <span className={`text-base font-bold uppercase tracking-[0.2em] ${textClass}`}>
          ECHOINTEL
        </span>
      )}
    </div>
  );
};
