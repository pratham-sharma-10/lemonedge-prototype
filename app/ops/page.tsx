"use client";
import * as React from "react";
import { FileText, Plus, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox, Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/page-header";
import { ApprovalPill, ApproveButton } from "@/components/approval";
import { SourceBadge } from "@/components/ai-status";
import { CopyButton } from "@/components/copy-button";
import { EmptyState, Notice, SectionTitle, Spinner, Stat } from "@/components/misc";
import { RoleBadge } from "@/components/guests/guest-list";
import { useToast } from "@/components/toast";
import { useWs } from "@/lib/use-ws";
import { updateWorkspace } from "@/lib/store";
import { approveAll, callAI } from "@/lib/actions";
import { fallbackGuestBriefs } from "@/lib/fallbacks";
import { toDinnerLite, toGuestLite } from "@/lib/lite";
import { metrics } from "@/lib/selectors";
import { cn, draftApproval, money, uid } from "@/lib/utils";
import type { GuestBriefInput, GuestBriefOutput } from "@/lib/ai-contracts";
import type { Guest } from "@/lib/types";

export default function OpsPage() {
  const ws = useWs();
  const toast = useToast();
  const m = metrics(ws);
  const [loading, setLoading] = React.useState(false);
  const over = m.budgetUsed > m.budget;
  const done = ws.checklist.filter((c) => c.done).length;
  const accepted = ws.guests.filter((g) => g.status === "Accepted" || g.status === "Attended").sort((a, b) => (b.score?.total ?? 0) - (a.score?.total ?? 0));
  const pendingBriefs = accepted.filter((g) => g.brief?.approval.state === "draft");

  const generateBriefs = async () => {
    if (!accepted.length) return;
    setLoading(true);
    const res = await callAI<GuestBriefInput, GuestBriefOutput>("guest-brief", { dinner: toDinnerLite(ws.dinner), guests: accepted.map(toGuestLite) }, fallbackGuestBriefs);
    updateWorkspace((w) => {
      for (const b of res.data.briefs) {
        const g = w.guests.find((x) => x.id === b.guestId);
        if (g) g.brief = { summary: b.summary, whyTheyMatter: b.whyTheyMatter, signals: b.signals, conversationStarter: b.conversationStarter, source: res.source, approval: draftApproval() };
      }
    });
    setLoading(false);
    toast(res.notice ?? `${res.data.briefs.length} one-pagers drafted`, res.notice ? "warning" : "success");
  };

  return (
    <div>
      <PageHeader step="ops" ws={ws} title="Event ops" description="The light-touch logistics: budget, the checklist that protects the evening, the run of show, and one-pagers so LemonEdge attendees know who they are sitting with." />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Budget</CardTitle>
            <CardDescription>Selecting a venue sets its minimum spend here automatically.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between text-sm">
                <span className="font-semibold">
                  <span className="tabular">{money(m.budgetUsed)}</span> <span className="font-normal text-ink-muted">of {money(m.budget)}</span>
                </span>
                <span className={cn("tabular text-xs font-semibold", over ? "text-danger" : "text-ink-muted")}>{over ? `${money(m.budgetUsed - m.budget)} over` : `${money(m.budget - m.budgetUsed)} left`}</span>
              </div>
              <Progress value={m.budgetUsed} max={m.budget || 1} tone={over ? "danger" : m.budgetUsed / (m.budget || 1) > 0.9 ? "warning" : "brand"} label="Budget used" className="h-2.5" />
            </div>
            <ul className="divide-y divide-line rounded-[10px] border border-line">
              {ws.budgetLines.map((b, i) => (
                <li key={b.id} className="flex items-center gap-2 px-3 py-2">
                  {b.id.startsWith("b-custom") ? (
                    <>
                      <label htmlFor={`bl-label-${b.id}`} className="sr-only">
                        Line name
                      </label>
                      <Input id={`bl-label-${b.id}`} value={b.label} onChange={(e) => updateWorkspace((w) => (w.budgetLines[i].label = e.target.value))} className="h-8 flex-1 text-sm" />
                    </>
                  ) : (
                    <label htmlFor={`bl-${b.id}`} className="flex-1 text-sm">
                      {b.label}
                    </label>
                  )}
                  <div className="relative w-28 shrink-0">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-ink-muted">$</span>
                    <Input
                      id={`bl-${b.id}`}
                      aria-label={b.id.startsWith("b-custom") ? "Amount" : undefined}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={50}
                      value={b.amount || ""}
                      placeholder="0"
                      onChange={(e) => updateWorkspace((w) => (w.budgetLines[i].amount = Math.max(0, Number(e.target.value) || 0)))}
                      className="tabular h-8 pl-6 text-right text-sm"
                    />
                  </div>
                  {b.id.startsWith("b-custom") ? (
                    <Button variant="ghost" size="icon" aria-label={`Remove ${b.label}`} onClick={() => updateWorkspace((w) => w.budgetLines.splice(i, 1))}>
                      <Trash2 aria-hidden />
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
            <Button variant="outline" size="sm" onClick={() => updateWorkspace((w) => w.budgetLines.push({ id: uid("b-custom"), label: "New line", amount: 0 }))}>
              <Plus aria-hidden /> Add line
            </Button>
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Cost per seat" value={money(m.costPerSeat)} hint={`${m.seats} seats`} />
              <Stat label="Cost per meeting" value={m.meetings ? money(m.costPerMeeting) : "n/a"} hint={m.meetings ? `${m.meetings} meetings booked` : "Shown after results come in"} />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Checklist</CardTitle>
                <span className="tabular text-sm text-ink-muted">
                  {done}/{ws.checklist.length}
                </span>
              </div>
              <Progress value={done} max={ws.checklist.length} tone="dark" label="Checklist complete" className="mt-1" />
            </CardHeader>
            <CardContent>
              <ul className="space-y-1">
                {ws.checklist.map((c, i) => (
                  <li key={c.id}>
                    <label className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-1.5 hover:bg-surface">
                      <Checkbox className="mt-0.5" checked={c.done} onChange={(e) => updateWorkspace((w) => (w.checklist[i].done = e.target.checked))} />
                      <span className={cn("text-sm", c.done && "text-ink-muted line-through decoration-ink-muted/50")}>{c.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Run of show</CardTitle>
              <CardDescription>Edit times and moments. Two minutes of LemonEdge, then the host leads.</CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="space-y-2">
                {ws.runOfShow.map((r, i) => (
                  <li key={r.id} className="flex items-center gap-2">
                    <label htmlFor={`ros-t-${r.id}`} className="sr-only">
                      Time
                    </label>
                    <Input id={`ros-t-${r.id}`} value={r.time} onChange={(e) => updateWorkspace((w) => (w.runOfShow[i].time = e.target.value))} className="tabular h-9 w-[84px] shrink-0 text-sm font-semibold" />
                    <label htmlFor={`ros-l-${r.id}`} className="sr-only">
                      Moment
                    </label>
                    <Input id={`ros-l-${r.id}`} value={r.label} onChange={(e) => updateWorkspace((w) => (w.runOfShow[i].label = e.target.value))} className="h-9 text-sm" />
                    <Button variant="ghost" size="icon" aria-label={`Remove ${r.label}`} onClick={() => updateWorkspace((w) => w.runOfShow.splice(i, 1))}>
                      <Trash2 aria-hidden />
                    </Button>
                  </li>
                ))}
              </ol>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => updateWorkspace((w) => w.runOfShow.push({ id: uid("r"), time: "", label: "" }))}>
                <Plus aria-hidden /> Add moment
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <section className="mt-10">
        <SectionTitle
          id="briefs"
          description="One page per accepted guest for LemonEdge attendees: role, firm, signals, why they matter, and one conversation starter."
          action={
            <div className="flex flex-wrap gap-2">
              {pendingBriefs.length > 1 ? (
                <Button variant="outline" size="sm" onClick={() => approveAll(pendingBriefs.map((g) => `brief:${g.id}`))}>
                  Approve all {pendingBriefs.length}
                </Button>
              ) : null}
              <Button size="sm" onClick={generateBriefs} disabled={loading || !accepted.length}>
                {loading ? <Spinner /> : <Sparkles aria-hidden />} {loading ? "Writing..." : accepted.some((g) => g.brief) ? "Rewrite one-pagers" : "Write one-pagers"}
              </Button>
            </div>
          }
        >
          Guest one-pagers
        </SectionTitle>
        <Notice tone="info" icon={<ShieldCheck aria-hidden />} className="mb-4">
          Built from your CRM data and public sources only.
        </Notice>
        {!accepted.length ? (
          <EmptyState icon={<FileText />} title="No accepted guests yet">
            One-pagers are written for guests marked Accepted or Attended.
          </EmptyState>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {accepted.map((g) => (
              <BriefCard key={g.id} g={g} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function BriefCard({ g }: { g: Guest }) {
  const b = g.brief;
  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold leading-snug">{g.name}</p>
          <p className="truncate text-xs text-ink-muted">
            {g.title}, {g.firm}
          </p>
        </div>
        <RoleBadge role={g.mixRole} relationship={g.relationship} />
      </div>
      {b ? (
        <>
          <div className="mt-2 flex flex-wrap gap-2">
            <SourceBadge source={b.source} />
            <ApprovalPill approval={b.approval} />
          </div>
          <dl className="mt-3 flex-1 space-y-2.5 text-sm">
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Who</dt>
              <dd className="leading-snug">{b.summary}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Why they matter</dt>
              <dd className="leading-snug text-ink-soft">{b.whyTheyMatter}</dd>
            </div>
            {b.signals.length ? (
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Signals</dt>
                <dd>
                  <ul className="list-disc pl-4 text-ink-soft">
                    {b.signals.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </dd>
              </div>
            ) : null}
            <div className="rounded-lg bg-brand-soft/60 p-2.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Conversation starter</dt>
              <dd className="leading-snug">{b.conversationStarter}</dd>
            </div>
          </dl>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <CopyButton text={`${g.name}, ${g.title}, ${g.firm}\n\n${b.summary}\n\nWhy they matter: ${b.whyTheyMatter}\n\nSignals: ${b.signals.join("; ")}\n\nConversation starter: ${b.conversationStarter}`} />
            <ApproveButton approvalKey={`brief:${g.id}`} approval={b.approval} />
          </div>
        </>
      ) : (
        <p className="mt-3 text-sm text-ink-muted">No one-pager yet. Click Write one-pagers.</p>
      )}
    </Card>
  );
}
