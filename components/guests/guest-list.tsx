"use client";
import * as React from "react";
import { Star, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { EmptyState } from "@/components/misc";
import { updateWorkspace } from "@/lib/store";
import type { Guest, GuestStatus, MixRole } from "@/lib/types";
import { cn } from "@/lib/utils";

export const STATUSES: GuestStatus[] = ["Shortlisted", "Invited", "Accepted", "Declined", "Waitlist", "Attended"];

const STATUS_STYLE: Record<GuestStatus, string> = {
  Shortlisted: "bg-surface text-ink-soft",
  Invited: "bg-[#e6f1fc] text-info-ink",
  Accepted: "bg-success-soft text-success",
  Attended: "bg-ink text-white",
  Declined: "bg-danger-soft text-danger",
  Waitlist: "bg-warning-soft text-warning",
};

export function RoleBadge({ role, relationship }: { role?: MixRole; relationship?: Guest["relationship"] }) {
  if (!role) return null;
  if (role === "Magnet")
    return (
      <Badge variant="brand">
        <Star aria-hidden /> Magnet
      </Badge>
    );
  if (role === "Client") return <Badge variant="success">{relationship === "Partner" ? "Partner voice" : "Client voice"}</Badge>;
  return <Badge variant="outline">Prospect</Badge>;
}

export function ScoreButton({ g }: { g: Guest }) {
  if (!g.score) return <span className="text-xs text-ink-muted">Not scored</span>;
  const s = g.score;
  const tone = s.total >= 75 ? "bg-brand text-ink" : s.total >= 60 ? "bg-brand-soft text-ink" : "bg-surface text-ink-soft";
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className={cn("tabular inline-flex h-8 min-w-11 items-center justify-center rounded-full px-2.5 text-sm font-bold transition-shadow hover:shadow-[0_0_0_2px_var(--color-ink)]", tone)} aria-label={`Fit score ${s.total} of 100. Show breakdown for ${g.name}`}>
          {s.total}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80">
        <p className="font-semibold">{g.name}: fit {s.total}/100</p>
        <p className="mt-0.5 text-xs text-ink-muted">{s.source === "ai" ? "Scored by AI against the same six factors." : "Transparent rules-based score (demo mode)."}</p>
        <ul className="mt-3 space-y-2">
          {s.breakdown.map((f) => (
            <li key={f.label}>
              <div className="flex justify-between text-xs">
                <span className="font-medium">{f.label}</span>
                <span className="tabular text-ink-muted">
                  {f.points}/{f.max}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface">
                <div className="h-full rounded-full bg-ink" style={{ width: `${(f.points / f.max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 border-t border-line pt-2 text-xs leading-relaxed text-ink-soft">{s.why}</p>
      </PopoverContent>
    </Popover>
  );
}

export function StatusSelect({ g, className }: { g: Guest; className?: string }) {
  return (
    <>
      <label htmlFor={`status-${g.id}`} className="sr-only">
        Status for {g.name}
      </label>
      <Select
        id={`status-${g.id}`}
        value={g.status}
        onChange={(e) =>
          updateWorkspace((w) => {
            const x = w.guests.find((y) => y.id === g.id);
            if (x) x.status = e.target.value as GuestStatus;
          })
        }
        className={cn("h-8 w-[124px] rounded-full border-0 text-xs font-semibold", STATUS_STYLE[g.status], className)}
      >
        {STATUSES.map((s) => (
          <option key={s} value={s} className="bg-white text-ink">
            {s}
          </option>
        ))}
      </Select>
    </>
  );
}

type FilterKey = "all" | "recommended" | "Client" | "Prospect" | "Magnet";

export function GuestList({ guests }: { guests: Guest[] }) {
  const [filter, setFilter] = React.useState<FilterKey>("all");
  const [status, setStatus] = React.useState<"" | GuestStatus>("");
  const list = guests
    .filter((g) => {
      if (filter === "recommended" && !g.recommended) return false;
      if ((filter === "Client" || filter === "Prospect" || filter === "Magnet") && g.mixRole !== filter) return false;
      if (status && g.status !== status) return false;
      return true;
    })
    .sort((a, b) => (b.score?.total ?? -1) - (a.score?.total ?? -1));

  const chips: { key: FilterKey; label: string; count: number }[] = [
    { key: "all", label: "All", count: guests.length },
    { key: "recommended", label: "Recommended", count: guests.filter((g) => g.recommended).length },
    { key: "Client", label: "Clients", count: guests.filter((g) => g.mixRole === "Client").length },
    { key: "Magnet", label: "Magnets", count: guests.filter((g) => g.mixRole === "Magnet").length },
    { key: "Prospect", label: "Prospects", count: guests.filter((g) => g.mixRole === "Prospect").length },
  ];

  if (!guests.length) {
    return (
      <EmptyState icon={<Users />} title="No guests yet">
        Upload a CSV of your shortlist or use the sample list to see scoring, the recommended mix and invite drafts.
      </EmptyState>
    );
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Filter guests" className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-pressed={filter === c.key}
              onClick={() => setFilter(c.key)}
              className={cn("h-8 rounded-full border px-3 text-xs font-semibold transition-colors", filter === c.key ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-soft hover:bg-surface")}
            >
              {c.label} <span className="tabular opacity-70">{c.count}</span>
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <label htmlFor="status-filter" className="text-xs font-semibold text-ink-muted">
            Status
          </label>
          <Select id="status-filter" value={status} onChange={(e) => setStatus(e.target.value as GuestStatus | "")} className="h-8 w-36 text-xs">
            <option value="">Any status</option>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </div>
      </div>

      <div className="overflow-hidden rounded-[10px] border border-line">
        <div className="hidden grid-cols-[minmax(0,1.3fr)_56px_minmax(0,1.6fr)_112px_132px] items-center gap-4 border-b border-line bg-surface px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted lg:grid">
          <span>Guest</span>
          <span>Fit</span>
          <span>Why invite</span>
          <span>Role</span>
          <span>Status</span>
        </div>
        <ul className="divide-y divide-line">
          {list.map((g) => (
            <li key={g.id} className={cn("grid gap-3 px-4 py-3.5 lg:grid-cols-[minmax(0,1.3fr)_56px_minmax(0,1.6fr)_112px_132px] lg:items-center lg:gap-4", g.recommended && "bg-brand-soft/25")}>
              <div className="flex min-w-0 items-start gap-3">
                <div className="lg:hidden">
                  <ScoreButton g={g} />
                </div>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-semibold leading-snug">
                    {g.name}
                    {g.recommended ? <Star className="size-3.5 fill-brand text-brand" aria-label="Recommended" /> : null}
                  </p>
                  <p className="truncate text-xs text-ink-muted">
                    {g.title}, {g.firm}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {g.firmType} · {g.aumBand} · {g.relationship}
                  </p>
                </div>
              </div>
              <div className="hidden lg:block">
                <ScoreButton g={g} />
              </div>
              <div className="min-w-0 text-sm leading-snug text-ink-soft">
                {g.score?.why ?? "Score this list to see why each person is worth inviting."}
                {g.signals.length ? (
                  <ul className="mt-1.5 flex flex-wrap gap-1">
                    {g.signals.map((s) => (
                      <li key={s} className="rounded-full bg-surface px-2 py-0.5 text-[11px] text-ink-soft">
                        {s}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <div className="flex items-center gap-2 lg:block">
                <RoleBadge role={g.mixRole} relationship={g.relationship} />
              </div>
              <div className="flex items-center gap-2">
                <StatusSelect g={g} />
              </div>
            </li>
          ))}
        </ul>
        {!list.length ? <p className="px-4 py-6 text-center text-sm text-ink-muted">No guests match this filter.</p> : null}
      </div>
    </div>
  );
}
