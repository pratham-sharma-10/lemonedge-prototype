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
import { budgetPlan, costsOf, syncBudget, type DinnerCosts } from "@/lib/v2";
import { TeamCard, MomentsCard, PhotoCard, RisksCard } from "@/components/ops-v2";
import type { GuestBriefInput, GuestBriefOutput } from "@/lib/ai-contracts";
import type { Guest } from "@/lib/types";

export default function OpsPage() {
  const ws = useWs();
  const toast = useToast();
  const m = metrics(ws);
  const [loading, setLoading] = React.useState(false);
  const plan = budgetPlan(ws.dinner, ws.lemonEdgeTeam.length);
  const costs = costsOf(ws.dinner);
  const venue = ws.venues.find((v) => v.id === ws.dinner.venueId);
  const setCost = (k: keyof DinnerCosts, v: number) =>
    updateWorkspace((w) => {
      w.dinner.costs = { ...costsOf(w.dinner), [k]: Math.max(0, v || 0) };
      syncBudget(w);
    });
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
      <PageHeader step="ops" ws={ws} title="Event ops" description="Who does what internally, the all-in budget, what makes the night memorable, the run of show, photo consent, and one-pagers so LemonEdge attendees know who they are sitting with." />
      <div className="mb-6">
        <TeamCard ws={ws} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Budget, all in</CardTitle>
            <CardDescription>Built backwards from {money(m.budget)}: fixed costs first, then the most food and wine that still fits once tax and tip are added.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between text-sm">
                <span className="font-semibold">
                  <span className="tabular">{money(plan.total)}</span> <span className="font-normal text-ink-muted">of {money(m.budget)}</span>
                </span>
                <span className={cn("tabular text-xs font-semibold", plan.total > m.budget ? "text-danger" : "text-ink-muted")}>{plan.total > m.budget ? `${money(plan.total - m.budget)} over` : `${money(m.budget - plan.total)} left`}</span>
              </div>
              <Progress value={plan.total} max={m.budget || 1} tone={plan.total > m.budget ? "danger" : "brand"} label="Budget planned" className="h-2.5" />
            </div>
            <ul className="divide-y divide-line rounded-[10px] border border-line">
              {plan.lines.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <span>{b.label}</span>
                  <span className="tabular font-semibold">{money(b.amount)}</span>
                </li>
              ))}
              <li className="flex items-center justify-between gap-3 bg-surface/60 px-3 py-2 text-sm font-bold">
                <span>Total</span>
                <span className="tabular">{money(plan.total)}</span>
              </li>
            </ul>
            {venue ? (
              <Notice tone={venue.minSpend > plan.food ? "warning" : "brand"} icon={<ShieldCheck aria-hidden />}>
                {venue.name}: minimum spend {money(venue.minSpend)}.{" "}
                {venue.minSpend > plan.food ? `That is ${money(venue.minSpend - plan.food)} more than the food and wine allowance. Pick another venue or raise the budget.` : `Fits inside the ${money(plan.food)} food and wine allowance (${money(plan.food / plan.seats)} a head).`}
              </Notice>
            ) : null}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Assumptions (edit)</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <CostInput id="c-tax" label="Tax %" value={+(costs.taxRate * 100).toFixed(3)} step={0.125} onChange={(v) => setCost("taxRate", v / 100)} />
                <CostInput id="c-tip" label="Tip %" value={Math.round(costs.tipRate * 100)} step={1} onChange={(v) => setCost("tipRate", v / 100)} />
                <CostInput id="c-photo" label="Photographer $" value={costs.photographer} step={50} onChange={(v) => setCost("photographer", v)} />
                <CostInput id="c-print" label="Print $" value={costs.print} step={10} onChange={(v) => setCost("print", v)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Cost per seat" value={money(plan.perSeat)} hint={`${plan.seats} seats incl. LemonEdge`} />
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

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <MomentsCard />
        <PhotoCard />
        <RisksCard />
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

function CostInput({ id, label, value, step, onChange }: { id: string; label: string; value: number; step: number; onChange: (v: number) => void }) {
  return (
    <div>
      <label htmlFor={id} className="text-xs font-semibold text-ink-muted">
        {label}
      </label>
      <Input id={id} type="number" min={0} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="tabular mt-1 h-9" />
    </div>
  );
}
