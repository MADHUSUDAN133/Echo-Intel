import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Activity,
  BarChart3,
  BookOpen,
  Clock,
  Eye,
  GitBranch,
  Home,
  Layers,
  Scale,
  Terminal,
  X,
} from "lucide-react";

import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { Button } from "@/components/ui/Button";

const SIDEBAR_FEATURES = [
  { to: "/", label: "HOME & OVERVIEW", icon: Home },
  { to: "/platform", label: "PROBLEM & LIFECYCLE", icon: Layers },
  { to: "/mosaic", label: "MOSAIC METHODOLOGY", icon: GitBranch },
  { to: "/time-machine", label: "DISINFORMATION TIME MACHINE", icon: Clock },
  { to: "/preview", label: "LIVE PLATFORM PREVIEW", icon: Eye },
  { to: "/responsible-ai", label: "RESPONSIBLE INTELLIGENCE", icon: Scale },
  { to: "/research", label: "RESEARCH & BENCHMARKS", icon: BarChart3 },
  { to: "/docs", label: "DOCUMENTATION", icon: BookOpen },
];

interface PlatformShellProps {
  children: React.ReactNode;
}

export const PlatformShell: React.FC<PlatformShellProps> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (evt: KeyboardEvent) => {
      if (evt.key === "Escape") {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-text-primary">
      <LandingNavbar
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
      />

      {/* Side-by-Side Push Layout: Website stays 100% visible (no dark backdrop overlay) */}
      <div className="flex flex-1 flex-col lg:flex-row">
        {sidebarOpen && (
          <aside
            className="w-full shrink-0 border-b border-white/15 bg-bg-secondary p-4 lg:w-64 lg:border-b-0 lg:border-r"
            aria-label="Feature Navigation Drawer"
          >
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <span className="text-xs font-bold uppercase tracking-widest text-[#ef4444]">
                PLATFORM FEATURES
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close menu"
                className="rounded border border-border-subtle p-1 text-text-secondary hover:border-white hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="mt-3 flex flex-wrap gap-1 lg:flex-col">
              {SIDEBAR_FEATURES.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-2.5 rounded px-3 py-2 text-[11px] font-bold uppercase tracking-wider transition-colors ${
                      active
                        ? "border border-[#dc2626] bg-[#dc2626] text-white"
                        : "border border-transparent text-text-secondary hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="mt-5 border-t border-border-subtle pt-4">
              <div className="text-[10px] font-bold uppercase tracking-widest text-text-muted">
                WORKSPACE ACCESS
              </div>
              <Link to="/console" onClick={() => setSidebarOpen(false)} className="mt-2 block">
                <Button variant="primary" size="sm" className="w-full">
                  <Terminal className="h-3.5 w-3.5" />
                  LAUNCH SOC CONSOLE
                </Button>
              </Link>
              <div className="mt-3 flex items-center gap-2 text-[11px] font-bold uppercase text-text-muted">
                <Activity className="h-3 w-3 text-[#10b981]" />
                <span>SIMULATED FEEDS READY</span>
              </div>
            </div>
          </aside>
        )}

        {/* Full-Width Content Area (Always Clearly Visible) */}
        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <main className="flex-1">{children}</main>

          <footer className="border-t border-border-subtle bg-bg-secondary px-6 py-5 sm:px-10">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-text-muted">
              <span className="font-bold uppercase tracking-wider text-text-secondary">
                ECHOINTEL · AUTONOMOUS MULTIMODAL DISINFORMATION INTELLIGENCE
              </span>
              <span>
                SHAASTRA 2027 / IIT MADRAS ISR INNOVATION HACKATHON · SIMULATED &amp; SANDBOX FEEDS ONLY
              </span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
};
