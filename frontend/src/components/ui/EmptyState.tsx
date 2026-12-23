import React from "react";
import { AlertCircle, Inbox } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
  variant?: "empty" | "error";
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  action,
  variant = "empty",
}) => {
  const Icon = variant === "error" ? AlertCircle : Inbox;
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border-strong bg-bg-secondary/60 px-6 py-10 text-center">
      <Icon
        className={`h-8 w-8 ${variant === "error" ? "text-status-danger" : "text-text-muted"}`}
      />
      <h3 className="mt-3 text-sm font-semibold text-text-primary">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-text-secondary">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};
