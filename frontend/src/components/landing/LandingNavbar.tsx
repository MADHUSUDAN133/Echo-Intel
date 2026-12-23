import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";

import { EchoLogo } from "@/components/EchoLogo";
import { Button } from "@/components/ui/Button";

interface LandingNavbarProps {
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
}

export const LandingNavbar: React.FC<LandingNavbarProps> = ({
  sidebarOpen = false,
  onToggleSidebar,
}) => {
  const location = useLocation();

  const navItems = [
    { label: "PLATFORM", to: "/platform" },
    { label: "MOSAIC", to: "/mosaic" },
    { label: "TIME MACHINE", to: "/time-machine" },
    { label: "RESEARCH", to: "/research" },
    { label: "DOCUMENTATION", to: "/docs" },
  ];

  return (
    <header
      className="sticky top-0 z-40 border-b border-white/15 bg-black/45 backdrop-blur-xl backdrop-saturate-150 shadow-[0_8px_32px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.16)]"
    >
      <div className="flex w-full items-center justify-between gap-4 px-5 py-3 sm:px-8">
        <div className="flex shrink-0 items-center gap-3">
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-expanded={sidebarOpen}
              aria-label={sidebarOpen ? "Close feature sidebar" : "Open feature sidebar"}
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                sidebarOpen
                  ? "border-[#dc2626] bg-[#dc2626]/90 text-white"
                  : "border-white/20 bg-white/5 text-white hover:border-white/45 hover:bg-white/10"
              }`}
            >
              {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              <span className="hidden sm:inline">MENU</span>
            </button>
          )}

          <Link
            to="/"
            className="shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
          >
            <EchoLogo theme="dark" />
          </Link>
        </div>

        <nav className="hidden items-center gap-4 xl:gap-7 lg:flex" aria-label="Primary">
          {navItems.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className={`whitespace-nowrap text-[11px] font-bold uppercase tracking-wider transition-colors hover:text-white ${
                location.pathname === item.to ? "text-[#ef4444]" : "text-text-secondary"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <Link to="/preview" className="hidden shrink-0 xl:block">
            <Button
              variant="ghost"
              size="sm"
              className="whitespace-nowrap border-white/25 bg-white/5 text-white hover:bg-white/15"
            >
              VIEW PLATFORM
            </Button>
          </Link>
          <Link to="/console" className="shrink-0">
            <Button variant="primary" size="sm" className="whitespace-nowrap">
              LAUNCH CONSOLE
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
};
