import * as React from "react";
import { cn } from "@/lib/utils";

export function Stat({ label, value, hint, className }: { label: string; value: React.ReactNode; hint?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-[10px] border border-line bg-white p-4", className)}>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</p>
      <p className="tabular mt-1.5 text-2xl font-bold tracking-tight text-ink">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-ink-muted">{hint}</p> : null}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: React.ReactNode; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[10px] border border-dashed border-line bg-surface/60 px-6 py-10 text-center">
      {icon ? <div className="mb-3 grid size-11 place-items-center rounded-full bg-white text-ink-soft [&_svg]:size-5">{icon}</div> : null}
      <p className="font-semibold text-ink">{title}</p>
      {children ? <div className="mt-1 max-w-md text-sm text-ink-muted">{children}</div> : null}
      {action ? <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

export function Notice({ tone = "info", icon, children, className }: { tone?: "info" | "warning" | "brand" | "neutral"; icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div
      role={tone === "warning" ? "alert" : undefined}
      className={cn(
        "flex items-start gap-2.5 rounded-[10px] px-4 py-3 text-sm leading-relaxed [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0",
        tone === "info" && "bg-[#eef6fd] text-[#174f80]",
        tone === "warning" && "bg-warning-soft text-[#6e4b0c]",
        tone === "brand" && "bg-brand-soft text-ink",
        tone === "neutral" && "bg-surface text-ink-soft",
        className,
      )}
    >
      {icon}
      <div>{children}</div>
    </div>
  );
}

export function SectionTitle({ children, description, action, id }: { children: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; id?: string }) {
  return (
    <div id={id} className="mb-3 flex scroll-mt-24 flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="text-lg font-semibold text-ink">{children}</h2>
        {description ? <p className="mt-0.5 text-sm text-ink-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden className={cn("inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent", className)} />;
}
