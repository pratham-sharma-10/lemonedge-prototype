"use client";
import { Check, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ApprovalStatus } from "@/lib/types";
import { cn, formatTimestamp } from "@/lib/utils";
import { approve, unapprove } from "@/lib/actions";
import { useToast } from "@/components/toast";

export function ApprovalPill({ approval, className }: { approval?: ApprovalStatus; className?: string }) {
  if (!approval) return null;
  if (approval.state === "approved") {
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold text-ink", className)}>
        <span className="grid size-4 place-items-center rounded-full bg-brand" aria-hidden>
          <Check className="size-3" strokeWidth={3} />
        </span>
        Approved by {approval.approvedBy ?? "Pratham"}
        {approval.approvedAt ? <span className="font-normal text-ink-muted">{formatTimestamp(approval.approvedAt)}</span> : null}
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning", className)}>
      <span className="size-1.5 rounded-full bg-warning" aria-hidden />
      Draft, needs approval
    </span>
  );
}

/** Approve / revert control for one AI output, addressed by its approval key. */
export function ApproveButton({ approvalKey, approval, label = "Approve", size = "sm", blockedReason }: { approvalKey: string; approval?: ApprovalStatus; label?: string; size?: "sm" | "md"; blockedReason?: string }) {
  const toast = useToast();
  if (!approval) return null;
  if (approval.state === "approved") {
    return (
      <Button variant="ghost" size={size} onClick={() => unapprove(approvalKey)} aria-label="Move back to draft">
        <RotateCcw aria-hidden /> Back to draft
      </Button>
    );
  }
  return (
    <Button
      size={size}
      disabled={!!blockedReason}
      title={blockedReason}
      onClick={() => {
        approve(approvalKey);
        toast("Approved. Marked ready to send.");
      }}
    >
      <Check aria-hidden /> {label}
    </Button>
  );
}
