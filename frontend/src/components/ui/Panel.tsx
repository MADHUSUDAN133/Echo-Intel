import React from "react";

interface PanelProps {
  children: React.ReactNode;
  className?: string;
  header?: React.ReactNode;
  actions?: React.ReactNode;
}

export const Panel: React.FC<PanelProps> = ({ children, className = "", header, actions }) => {
  return (
    <section className={`cyber-dossier rounded ${className}`}>
      {(header || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle bg-bg-surface px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white">
            <span className="inline-block h-2.5 w-0.5 bg-[#dc2626]" aria-hidden="true" />
            <span>{header}</span>
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
};
