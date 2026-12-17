import { cn } from "@/lib/utils";

export function Progress({ value, max = 100, className, tone = "brand", label }: { value: number; max?: number; className?: string; tone?: "brand" | "warning" | "danger" | "success" | "dark"; label: string }) {
  const pctVal = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const color = { brand: "bg-brand", warning: "bg-[#d9a335]", danger: "bg-danger", success: "bg-success", dark: "bg-ink" }[tone];
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(pctVal)} aria-valuemin={0} aria-valuemax={100} className={cn("h-2 w-full overflow-hidden rounded-full bg-surface", className)}>
      <div className={cn("h-full rounded-full transition-[width]", color)} style={{ width: `${pctVal}%` }} />
    </div>
  );
}
