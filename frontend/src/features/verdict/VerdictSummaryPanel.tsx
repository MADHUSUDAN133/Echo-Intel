import React, { useState } from "react";
import { CheckCircle2, HelpCircle, ShieldAlert } from "lucide-react";

import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { ReviewerDecision, Verdict } from "@/types/echointel";

interface VerdictSummaryPanelProps {
  verdict: Verdict;
  reviews?: ReviewerDecision[];
  onSubmitReview?: (payload: {
    decision: "accept" | "reject" | "inconclusive";
    reviewer_name: string;
    notes: string;
  }) => Promise<void>;
}

function labelTone(label: string): BadgeTone {
  const lower = label.toLowerCase();
  if (lower.includes("consistent") || lower === "supported") return "success";
  if (lower.includes("contradicted") || lower.includes("manipulated") || lower.includes("ai-generated")) return "danger";
  if (lower.includes("misleading")) return "amber";
  return "neutral";
}

export const VerdictSummaryPanel: React.FC<VerdictSummaryPanelProps> = ({
  verdict,
  reviews = [],
  onSubmitReview,
}) => {
  const [notes, setNotes] = useState("");
  const [reviewerName, setReviewerName] = useState("investigator-01");
  const [submitting, setSubmitting] = useState(false);

  const handleDecision = async (decision: "accept" | "reject" | "inconclusive") => {
    if (!onSubmitReview) return;
    setSubmitting(true);
    try {
      await onSubmitReview({ decision, reviewer_name: reviewerName, notes });
      setNotes("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded border border-border-subtle bg-bg-primary p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
            Media Authenticity Dimension
          </div>
          <div className="mt-2">
            <Badge tone={labelTone(verdict.media_authenticity_label)}>
              {verdict.media_authenticity_label}
            </Badge>
          </div>
        </div>

        <div className="rounded border border-border-subtle bg-bg-primary p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
            Claim & Context Dimension
          </div>
          <div className="mt-2">
            <Badge tone={labelTone(verdict.claim_context_label)}>
              {verdict.claim_context_label}
            </Badge>
          </div>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-text-secondary">{verdict.explanation}</p>

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded border border-border-subtle bg-bg-primary px-3 py-2">
          <div className="text-[11px] text-text-muted">Supporting</div>
          <div className="font-mono-data text-lg font-semibold text-status-success">
            {verdict.supporting_count}
          </div>
        </div>
        <div className="rounded border border-border-subtle bg-bg-primary px-3 py-2">
          <div className="text-[11px] text-text-muted">Contradicting</div>
          <div className="font-mono-data text-lg font-semibold text-status-danger">
            {verdict.contradicting_count}
          </div>
        </div>
        <div className="rounded border border-border-subtle bg-bg-primary px-3 py-2">
          <div className="text-[11px] text-text-muted">Uncertainty</div>
          <div className="font-mono-data text-lg font-semibold text-accent-amber">
            {(verdict.uncertainty_score * 100).toFixed(0)}%
          </div>
        </div>
        <div className="rounded border border-border-subtle bg-bg-primary px-3 py-2">
          <div className="text-[11px] text-text-muted">Queue Priority</div>
          <div className="font-mono-data text-lg font-semibold text-accent-cyan">
            {verdict.priority_score.toFixed(2)}
          </div>
        </div>
      </div>

      {verdict.uncertainty_reasons_json.length > 0 && (
        <div className="rounded border border-accent-amber/30 bg-accent-amber-dim/40 p-3">
          <div className="text-xs font-semibold text-accent-amber">Explicit Uncertainty Factors</div>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-text-secondary">
            {verdict.uncertainty_reasons_json.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {onSubmitReview && (
        <div className="rounded border border-border-strong bg-bg-primary p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-text-primary">
            Human Investigator Review Controls
          </div>
          <p className="mt-1 text-xs text-text-secondary">
            Automated findings inform triage only. No automated censorship is performed.
          </p>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="Reviewer ID"
              className="rounded border border-border-subtle bg-bg-secondary px-3 py-1.5 text-xs text-text-primary focus:border-accent-cyan focus:outline-none"
            />
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Investigator notes & rationale..."
              className="rounded border border-border-subtle bg-bg-secondary px-3 py-1.5 text-xs text-text-primary focus:border-accent-cyan focus:outline-none sm:col-span-2"
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={submitting}
              onClick={() => handleDecision("accept")}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Accept Assessment
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={submitting}
              onClick={() => handleDecision("reject")}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Reject Finding
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={submitting}
              onClick={() => handleDecision("inconclusive")}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Mark Inconclusive
            </Button>
          </div>

          {reviews.length > 0 && (
            <div className="mt-3 space-y-1.5 border-t border-border-subtle pt-2.5">
              <div className="text-[11px] font-medium text-text-muted">Recorded Decisions</div>
              {reviews.map((rev) => (
                <div key={rev.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-text-primary">
                    <strong className="uppercase text-accent-cyan">{rev.decision}</strong> by{" "}
                    <span className="font-mono-data">{rev.reviewer_name}</span>
                    {rev.notes ? ` — "${rev.notes}"` : ""}
                  </span>
                  <span className="font-mono-data text-[11px] text-text-muted">
                    {new Date(rev.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
