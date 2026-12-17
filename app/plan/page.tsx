"use client";
import * as React from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { DinnerFields, type DinnerFieldValues } from "@/components/dinner-fields";
import { PageHeader } from "@/components/page-header";
import { ApprovalPill, ApproveButton } from "@/components/approval";
import { SourceBadge } from "@/components/ai-status";
import { Spinner } from "@/components/misc";
import { useToast } from "@/components/toast";
import { useWs } from "@/lib/use-ws";
import { updateWorkspace } from "@/lib/store";
import { callAI } from "@/lib/actions";
import { fallbackSharpen } from "@/lib/fallbacks";
import { toDinnerLite } from "@/lib/lite";
import { normalizeSeats } from "@/lib/seating";
import { draftApproval, money } from "@/lib/utils";
import { budgetPlan, guestCount, syncBudget, targetsOf, DEFAULT_TARGETS, type DinnerTargets } from "@/lib/v2";
import { mixTargets } from "@/lib/scoring";
import type { SharpenInput, SharpenOutput } from "@/lib/ai-contracts";

export default function PlanPage() {
  const ws = useWs();
  const d = ws.dinner;
  const toast = useToast();
  const [loading, setLoading] = React.useState(false);

  const onChange = (patch: Partial<DinnerFieldValues>) =>
    updateWorkspace((w) => {
      Object.assign(w.dinner, patch);
      if (patch.seats !== undefined) w.seats = normalizeSeats(w);
      syncBudget(w);
    });

  const sharpen = async () => {
    if (!d.topic.trim()) {
      toast("Add a topic first, then sharpen it.", "warning");
      return;
    }
    setLoading(true);
    const res = await callAI<SharpenInput, SharpenOutput>("sharpen-topic", { dinner: toDinnerLite(d) }, fallbackSharpen);
    updateWorkspace((w) => {
      w.dinner.sharpened = { ...res.data, source: res.source, approval: draftApproval() };
    });
    setLoading(false);
    if (res.notice) toast(res.notice, "warning");
    else toast("Topic sharpened. Review and approve it.");
  };

  const editSharp = (fn: (s: NonNullable<typeof d.sharpened>) => void) =>
    updateWorkspace((w) => {
      if (w.dinner.sharpened) {
        fn(w.dinner.sharpened);
        w.dinner.sharpened.approval = draftApproval();
      }
    });

  return (
    <div>
      <PageHeader step="plan" ws={ws} title="Plan the dinner" description="Pick one real pain point, a date clear of quarter-end, and a host who is a respected customer CFO. Set the number of guests and the budget; everything else recalculates." />
      <PlanSummary ws={ws} />
      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Dinner details</CardTitle>
          </CardHeader>
          <CardContent>
            <DinnerFields value={d} onChange={onChange} idPrefix="plan" lemonEdgeCount={ws.lemonEdgeTeam.length} />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle>Sharpen the topic</CardTitle>
                  <CardDescription>A sharper title, 3 questions for the host, and the one closing question.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button onClick={sharpen} disabled={loading} className="w-full sm:w-auto">
                {loading ? <Spinner /> : <Sparkles aria-hidden />} {loading ? "Sharpening..." : d.sharpened ? "Sharpen again" : "Sharpen the topic"}
              </Button>
              {d.sharpened ? (
                <div className="space-y-4 rounded-[10px] border border-line bg-surface/50 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <SourceBadge source={d.sharpened.source} />
                    <ApprovalPill approval={d.sharpened.approval} />
                  </div>
                  <div>
                    <label htmlFor="sharp-title" className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      Title
                    </label>
                    <Textarea id="sharp-title" className="mt-1 min-h-16 text-[15px] font-semibold" value={d.sharpened.title} onChange={(e) => editSharp((s) => (s.title = e.target.value))} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Host&apos;s 3 questions</p>
                    <ol className="mt-1 space-y-2">
                      {d.sharpened.questions.map((q, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="tabular mt-2.5 text-xs font-bold text-ink-muted">{i + 1}</span>
                          <label htmlFor={`sharp-q-${i}`} className="sr-only">
                            Question {i + 1}
                          </label>
                          <Textarea id={`sharp-q-${i}`} className="min-h-14 text-sm" value={q} onChange={(e) => editSharp((s) => (s.questions[i] = e.target.value))} />
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Closing question</p>
                    <p className="mt-1 text-sm font-medium">{d.sharpened.closingQuestion}</p>
                  </div>
                  <div className="flex justify-end">
                    <ApproveButton approvalKey="sharpened" approval={d.sharpened.approval} />
                  </div>
                </div>
              ) : (
                <p className="text-sm text-ink-muted">Nothing yet. Click the button to get a draft you can edit and approve.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>LemonEdge at the table</CardTitle>
              <CardDescription>Welcome guests in 2 minutes, then simply take part. Seated apart, never side by side.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {ws.lemonEdgeTeam.map((le, i) => (
                <div key={le.id} className="flex items-end gap-2">
                  <div className="grid flex-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label htmlFor={`le-name-${i}`} className="text-xs font-semibold text-ink-muted">
                        Name
                      </label>
                      <Input id={`le-name-${i}`} value={le.name} onChange={(e) => updateWorkspace((w) => (w.lemonEdgeTeam[i].name = e.target.value))} />
                    </div>
                    <div>
                      <label htmlFor={`le-role-${i}`} className="text-xs font-semibold text-ink-muted">
                        Role
                      </label>
                      <Input id={`le-role-${i}`} value={le.role} onChange={(e) => updateWorkspace((w) => (w.lemonEdgeTeam[i].role = e.target.value))} />
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${le.name}`}
                    disabled={ws.lemonEdgeTeam.length <= 1}
                    onClick={() =>
                      updateWorkspace((w) => {
                        w.lemonEdgeTeam.splice(i, 1);
                        w.seats = w.seats.map((s) => (s.occupant === le.id ? { ...s, occupant: null } : s));
                        w.dinner.seats -= 1;
                        w.seats = normalizeSeats(w);
                        syncBudget(w);
                      })
                    }
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              ))}
              {ws.lemonEdgeTeam.length < 3 ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    updateWorkspace((w) => {
                      const used = new Set(w.lemonEdgeTeam.map((l) => l.id));
                      let n = 0;
                      while (used.has(`le-${n}`)) n++;
                      w.lemonEdgeTeam.push({ id: `le-${n}`, name: "", role: "LemonEdge" });
                      w.dinner.seats += 1;
                      w.seats = normalizeSeats(w);
                      syncBudget(w);
                    })
                  }
                >
                  <Plus aria-hidden /> Add attendee
                </Button>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function PlanSummary({ ws }: { ws: ReturnType<typeof useWs> }) {
  const plan = budgetPlan(ws.dinner, ws.lemonEdgeTeam.length);
  const t = mixTargets(ws.dinner.seats, ws.lemonEdgeTeam.length);
  const targets = targetsOf(ws.dinner);
  const guests = guestCount(ws);
  const setTarget = (k: keyof DinnerTargets, v: number) =>
    updateWorkspace((w) => {
      w.dinner.targets = { ...DEFAULT_TARGETS, ...(w.dinner.targets ?? {}), [k]: Math.max(0, Math.round(v) || 0) };
    });
  const labels: Record<keyof DinnerTargets, string> = { meetings: "Meetings in 30 days", opportunities: "Qualified opportunities", coHosts: "Magnet agrees to co-host", quotes: "Approved quotes" };
  return (
    <div className="mb-6 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
      <Card className="p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">What your inputs mean</p>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Fig label="Seats" value={`${plan.seats}`} hint={`${guests} guests + ${ws.lemonEdgeTeam.length} LemonEdge`} />
          <Fig label="Invite" value={`${t.inviteTarget}`} hint="about 1.75x, plus a waitlist" />
          <Fig label="Food and wine" value={money(plan.food)} hint="after tax, tip and extras" />
          <Fig label="All in per seat" value={money(plan.perSeat)} hint={`${money(plan.perGuest)} per guest`} />
        </dl>
        <p className="mt-3 text-xs text-ink-muted">
          The room: {t.seatClients}, {t.seatMagnets}, {t.seatProspects}.
        </p>
      </Card>
      <Card className="p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Success targets (30 days)</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {(Object.keys(labels) as (keyof DinnerTargets)[]).map((k) => (
            <div key={k}>
              <label htmlFor={`target-${k}`} className="text-xs font-semibold text-ink-muted">
                {labels[k]}
              </label>
              <Input id={`target-${k}`} type="number" min={0} value={targets[k]} onChange={(e) => setTarget(k, Number(e.target.value))} className="tabular mt-1 h-9" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function Fig({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{label}</dt>
      <dd className="tabular mt-0.5 text-xl font-bold">{value}</dd>
      <dd className="text-[11px] leading-snug text-ink-muted">{hint}</dd>
    </div>
  );
}
