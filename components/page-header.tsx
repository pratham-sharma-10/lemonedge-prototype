"use client";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StepBadge } from "@/components/step-badge";
import type { StepId, Workspace } from "@/lib/types";
import { STEPS, stepStatus } from "@/lib/selectors";
import { setStepApproval } from "@/lib/actions";
import { formatTimestamp } from "@/lib/utils";
import { useToast } from "@/components/toast";

export function PageHeader({ title, description, step, ws, children }: { title: string; description?: string; step?: StepId; ws?: Workspace; children?: React.ReactNode }) {
  const toast = useToast();
  const idx = step ? STEPS.findIndex((s) => s.id === step) : -1;
  const status = step && ws ? stepStatus(ws, step) : null;
  const approval = step && ws ? ws.dinner.stepApprovals[step] : undefined;
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-line pb-5 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {idx >= 0 ? <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Step {idx + 1} of 6</p> : null}
        <h1 className="headline-dot text-2xl font-extrabold tracking-tight text-ink md:text-[30px]">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-ink-soft">{description}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        {step && status ? (
          <div className="flex items-center gap-2">
            <StepBadge status={status} />
            {status === "Approved" ? (
              <Button variant="ghost" size="sm" onClick={() => setStepApproval(step, false)} title={approval?.approvedAt ? `Approved ${formatTimestamp(approval.approvedAt)}` : undefined}>
                Reopen step
              </Button>
            ) : (
              <Button
                variant="dark"
                size="sm"
                onClick={() => {
                  setStepApproval(step, true);
                  toast("Step approved by Pratham");
                }}
              >
                <Check aria-hidden /> Approve step
              </Button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
