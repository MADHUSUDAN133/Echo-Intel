import React from "react";

interface EchoLogoProps {
  size?: number;
  showWordmark?: boolean;
  theme?: "dark" | "light";
}

export const EchoLogo: React.FC<EchoLogoProps> = ({
  size = 38,
  showWordmark = true,
  theme = "dark",
}) => {
  const strokeMain = theme === "light" ? "#000000" : "#ffffff";
  const crestFill = theme === "light" ? "#f5f5f5" : "#0b0b0b";
  const rimColor = theme === "light" ? "#a3a3a3" : "#404040";
  const textClass = theme === "light" ? "text-black" : "text-white";
  const subTextClass = theme === "light" ? "text-neutral-600" : "text-text-muted";

  return (
    <div className="inline-flex items-center gap-3 select-none">
      {/* Bespoke ECHOINTEL Shield-Crest + Echo-Signal "E" Brand Emblem */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_2px_10px_rgba(220,38,38,0.22)]"
      >
        <path
          d="M24 3L41 10.5V24.5C41 33.8 33.6 41.2 24 45C14.4 41.2 7 33.8 7 24.5V10.5L24 3Z"
          fill={crestFill}
          stroke={strokeMain}
          strokeWidth="1.5"
        />
        <path
          d="M24 6.5L37.5 12.6V24.2C37.5 31.6 31.4 37.6 24 41C16.6 37.6 10.5 31.6 10.5 24.2V12.6L24 6.5Z"
          stroke={rimColor}
          strokeWidth="0.9"
        />
        <path d="M24 3V6.5M14 7.5L15.8 10.2M34 7.5L32.2 10.2" stroke="#dc2626" strokeWidth="1.1" />
        <path
          d="M15.5 16H26.8L24.2 19.3H19.1V22.3H24.9L23 25.4H19.1V28.7H27.2L24.6 32H15.5V16Z"
          fill={strokeMain}
        />
        <path
          d="M28.6 18.2C30.8 20.1 32 22.3 32 24.1C32 26.1 30.8 28.3 28.6 30.1"
          stroke="#dc2626"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <path
          d="M31.8 15.3C34.8 18.1 36.1 21.1 36.1 24.1C36.1 27.2 34.8 30.2 31.8 33"
          stroke="#ef4444"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeOpacity="0.8"
        />
        <circle cx="26.3" cy="24.1" r="2.1" fill="#dc2626" />
        <circle cx="26.3" cy="24.1" r="0.75" fill="#ffffff" />
      </svg>

      {showWordmark && (
        <div className="flex flex-col leading-none">
          <div className="flex items-center gap-1.5">
            <span className={`text-base font-bold uppercase tracking-[0.22em] ${textClass}`}>
              ECHO
            </span>
            <span className="h-3.5 w-[1.5px] bg-[#dc2626]" aria-hidden="true" />
            <span className="text-base font-bold uppercase tracking-[0.22em] text-[#ef4444]">
              INTEL
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <span className="h-[1px] w-3 bg-[#dc2626]" aria-hidden="true" />
            <span className={`text-[8.5px] font-bold uppercase tracking-[0.28em] ${subTextClass}`}>
              MOSAIC · AUTONOMOUS INTEL
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
