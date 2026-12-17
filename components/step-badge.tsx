import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { StepStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export function StepBadge({ status }: { status: StepStatus }) {
  if (status === "Approved")
    return (
      <Badge variant="brand">
        <Check aria-hidden strokeWidth={3} /> Approved
      </Badge>
    );
  if (status === "In progress") return <Badge variant="info">In progress</Badge>;
  return <Badge variant="outline">Not started</Badge>;
}

export function StepDot({ status, className }: { status: StepStatus; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-5 shrink-0 place-items-center rounded-full border text-[10px]",
        status === "Approved" && "border-brand bg-brand text-ink",
        status === "In progress" && "border-info bg-[#e6f1fc]",
        status === "Not started" && "border-line bg-white",
        className,
      )}
    >
      {status === "Approved" ? <Check className="size-3" strokeWidth={3} /> : status === "In progress" ? <span className="size-1.5 rounded-full bg-info" /> : null}
    </span>
  );
}
