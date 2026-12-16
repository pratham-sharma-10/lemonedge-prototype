"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox, Input, Label } from "@/components/ui/input";
import { PageHeader } from "@/components/page-header";
import { Notice, Stat } from "@/components/misc";
import { RoleBadge } from "@/components/guests/guest-list";
import { useWs } from "@/lib/use-ws";
import { updateWorkspace } from "@/lib/store";
import { metrics } from "@/lib/selectors";
import { cn, money, pct } from "@/lib/utils";
import type { Results } from "@/lib/types";

export default function ResultsPage() {
  const ws = useWs();
  const m = metrics(ws);
  const [scope, setScope] = React.useState<"attended" | "invited">("attended");
  const rows = ws.guests
    .filter((g) => (scope === "attended" ? g.status === "Attended" || g.status === "Accepted" : g.status !== "Shortlisted"))
    .sort((a, b) => Number(b.meetingBooked) - Number(a.meetingBooked) || b.pipeline - a.pipeline || a.name.localeCompare(b.name));
  const r = ws.results;
  const engagementRate = r.impressions ? m.engagement / r.impressions : 0;

  const stages = [
    { label: "Invited", value: m.invited, note: "Invites sent" },
    { label: "Accepted", value: m.accepted, note: m.invited ? `${pct(m.acceptanceRate)} of invited` : "" },
    { label: "Attended", value: m.attended, note: m.accepted ? `${pct(m.showRate)} of accepted` : "" },
    { label: "Meetings", value: m.meetings, note: m.attended ? `${pct(m.meetings / m.attended)} of attendees, within 30 days` : "" },
  ];

  return (
    <div>
      <PageHeader title="Results" description="Did the room turn into pipeline? Update meetings and pipeline per guest as they happen. Everything here is entered by you; nothing is pulled from a CRM yet." />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Invites sent" value={m.invited} />
        <Stat label="Accepted" value={m.accepted} hint={`${pct(m.acceptanceRate)} acceptance rate`} />
        <Stat label="Attended" value={m.attended} hint={`${pct(m.showRate)} show rate`} />
        <Stat label="Meetings in 30 days" value={m.meetings} />
        <Stat label="Pipeline influenced" value={money(m.pipeline, { compact: true })} />
        <Stat label="Cost per meeting" value={m.meetings ? money(m.costPerMeeting) : "n/a"} hint={`${money(m.budgetUsed)} spent`} />
        <Stat label="Cost per attendee" value={m.attended ? money(m.budgetUsed / m.attended) : "n/a"} />
        <Stat label="Pipeline per dollar" value={m.budgetUsed && m.pipeline ? `${Math.round(m.pipeline / m.budgetUsed)}x` : "n/a"} hint="Pipeline divided by spend" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Funnel</CardTitle>
            <CardDescription>From invite to meeting. Meetings count if booked within 30 days of the dinner.</CardDescription>
          </CardHeader>
          <CardContent>
            <Funnel stages={stages} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Content engagement</CardTitle>
            <CardDescription>From the LinkedIn post and X thread, entered by hand.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  ["impressions", "Impressions"],
                  ["reactions", "Reactions"],
                  ["comments", "Comments"],
                  ["reposts", "Reposts"],
                ] as [keyof Results, string][]
              ).map(([k, label]) => (
                <div key={k}>
                  <Label htmlFor={`r-${k}`} className="text-xs uppercase tracking-wide text-ink-muted">
                    {label}
                  </Label>
                  <Input
                    id={`r-${k}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={r[k] || ""}
                    placeholder="0"
                    onChange={(e) => updateWorkspace((w) => (w.results[k] = Math.max(0, Number(e.target.value) || 0)))}
                    className="tabular mt-1"
                  />
                </div>
              ))}
            </div>
            <div className="flex items-baseline justify-between rounded-[10px] bg-surface px-4 py-3">
              <span className="text-sm text-ink-soft">Engagement rate</span>
              <span className="tabular text-lg font-bold">{r.impressions ? pct(engagementRate, 1) : "n/a"}</span>
            </div>
            <p className="text-xs text-ink-muted">
              {ws.guests.filter((g) => g.engagedWithPost).length} invited guests engaged with the post. They go to the top of the{" "}
              <Link href="/after?tab=next" className="font-semibold text-ink underline underline-offset-2">
                next invite list
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Per guest</CardTitle>
              <CardDescription>Tick a meeting when it is booked and add the pipeline it touches.</CardDescription>
            </div>
            <div className="inline-flex rounded-full bg-surface p-1" role="group" aria-label="Which guests">
              {(["attended", "invited"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={scope === s}
                  onClick={() => setScope(s)}
                  className={cn("h-8 rounded-full px-3.5 text-sm font-semibold", scope === s ? "bg-white text-ink shadow-[0_0_0_1px_var(--color-line)]" : "text-ink-soft hover:text-ink")}
                >
                  {s === "attended" ? "Attendees" : "Everyone invited"}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {rows.length ? (
            <>
            <ul className="divide-y divide-line md:hidden">
              {rows.map((g) => {
                const i = ws.guests.findIndex((x) => x.id === g.id);
                return (
                  <li key={g.id} className="py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{g.name}</span>
                      <RoleBadge role={g.mixRole} relationship={g.relationship} />
                    </div>
                    <p className="text-xs text-ink-muted">
                      {g.title}, {g.firm} · {g.status}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                      <label className="flex items-center gap-2 text-sm">
                        <Checkbox checked={g.meetingBooked} onChange={(e) => updateWorkspace((w) => (w.guests[i].meetingBooked = e.target.checked))} /> Meeting
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <Checkbox checked={g.engagedWithPost} onChange={(e) => updateWorkspace((w) => (w.guests[i].engagedWithPost = e.target.checked))} /> Engaged
                      </label>
                      <div className="relative ml-auto w-32">
                        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted">$</span>
                        <Input
                          aria-label={`Pipeline for ${g.name}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={10000}
                          value={g.pipeline || ""}
                          placeholder="0"
                          onChange={(e) => updateWorkspace((w) => (w.guests[i].pipeline = Math.max(0, Number(e.target.value) || 0)))}
                          className="tabular h-9 pl-6 text-right"
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
              <li className="flex justify-between py-3 text-sm font-semibold">
                <span>Total</span>
                <span className="tabular">
                  {rows.filter((g) => g.meetingBooked).length} meetings · {money(rows.reduce((a, g) => a + g.pipeline, 0))}
                </span>
              </li>
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-muted">
                    <th className="py-2 pr-3 font-semibold">Guest</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                    <th className="px-3 py-2 text-center font-semibold">Meeting</th>
                    <th className="px-3 py-2 font-semibold">Pipeline</th>
                    <th className="py-2 pl-3 text-center font-semibold">Engaged with post</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((g) => {
                    const i = ws.guests.findIndex((x) => x.id === g.id);
                    return (
                      <tr key={g.id}>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">{g.name}</span>
                            <RoleBadge role={g.mixRole} relationship={g.relationship} />
                          </div>
                          <span className="text-xs text-ink-muted">
                            {g.title}, {g.firm}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-ink-soft">{g.status}</td>
                        <td className="px-3 py-2.5 text-center">
                          <Checkbox aria-label={`Meeting booked with ${g.name}`} checked={g.meetingBooked} onChange={(e) => updateWorkspace((w) => (w.guests[i].meetingBooked = e.target.checked))} />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="relative w-32">
                            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted">$</span>
                            <Input
                              aria-label={`Pipeline for ${g.name}`}
                              type="number"
                              inputMode="numeric"
                              min={0}
                              step={10000}
                              value={g.pipeline || ""}
                              placeholder="0"
                              onChange={(e) => updateWorkspace((w) => (w.guests[i].pipeline = Math.max(0, Number(e.target.value) || 0)))}
                              className="tabular h-9 pl-6 text-right"
                            />
                          </div>
                        </td>
                        <td className="py-2.5 pl-3 text-center">
                          <Checkbox aria-label={`${g.name} engaged with the post`} checked={g.engagedWithPost} onChange={(e) => updateWorkspace((w) => (w.guests[i].engagedWithPost = e.target.checked))} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line font-semibold">
                    <td className="py-2.5 pr-3">Total</td>
                    <td />
                    <td className="tabular px-3 py-2.5 text-center">{rows.filter((g) => g.meetingBooked).length}</td>
                    <td className="tabular px-3 py-2.5">{money(rows.reduce((a, g) => a + g.pipeline, 0))}</td>
                    <td className="tabular py-2.5 pl-3 text-center">{rows.filter((g) => g.engagedWithPost).length}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            </>
          ) : (
            <Notice tone="neutral" icon={<Info aria-hidden />}>
              No {scope === "attended" ? "attendees" : "invited guests"} yet. Results fill in as guests move through the Guests step.
              <Button asChild variant="outline" size="sm" className="ml-2">
                <Link href="/guests">
                  Go to Guests <ArrowRight aria-hidden />
                </Link>
              </Button>
            </Notice>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/** Single-series horizontal bars, anchored to a shared baseline. Values are always labeled in text ink. */
function Funnel({ stages }: { stages: { label: string; value: number; note: string }[] }) {
  const max = Math.max(1, ...stages.map((s) => s.value));
  const [hover, setHover] = React.useState<number | null>(null);
  return (
    <ol className="space-y-3" aria-label="Funnel from invited to meetings">
      {stages.map((s, i) => (
        <li key={s.label} className="grid grid-cols-[76px_minmax(0,1fr)] items-center gap-3">
          <span className="text-sm font-semibold">{s.label}</span>
          <div
            className="relative flex items-center gap-2 rounded-md py-1 outline-none"
            tabIndex={0}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            aria-label={`${s.label}: ${s.value}${s.note ? `, ${s.note}` : ""}`}
          >
            <div className="h-7 min-w-1 rounded-r-[4px] transition-[width] duration-300" style={{ width: `${(s.value / max) * 82}%`, background: i === stages.length - 1 ? "var(--color-ink)" : "var(--color-brand)", opacity: hover === null || hover === i ? 1 : 0.55 }} />
            <span className="tabular shrink-0 text-sm font-bold">{s.value}</span>
            {hover === i && s.note ? (
              <span role="tooltip" className="pointer-events-none absolute -top-8 left-0 z-10 whitespace-nowrap rounded-md bg-ink px-2.5 py-1 text-xs font-medium text-white">
                {s.label}: {s.value}. {s.note}
              </span>
            ) : null}
          </div>
          {s.note && i > 0 ? <span className="col-start-2 -mt-2 text-xs text-ink-muted">{s.note}</span> : null}
        </li>
      ))}
    </ol>
  );
}
