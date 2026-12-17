"use client";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CircleAlert, CircleCheck, Gift, Lock, Mail, Megaphone, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox, Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/page-header";
import { ApprovalPill, ApproveButton } from "@/components/approval";
import { SourceBadge } from "@/components/ai-status";
import { CopyButton } from "@/components/copy-button";
import { EmptyState, Notice, Spinner } from "@/components/misc";
import { RoleBadge } from "@/components/guests/guest-list";
import { VoicesTab } from "@/components/after/voices-tab";
import { useToast } from "@/components/toast";
import { useWs } from "@/lib/use-ws";
import { addWorkspace, updateWorkspace, useAppState } from "@/lib/store";
import { approveAll, callAI } from "@/lib/actions";
import { fallbackContentPack, fallbackFollowUps } from "@/lib/fallbacks";
import { forbiddenTerms, packChecks, type ContentCheck } from "@/lib/content-rules";
import { toDinnerLite, toGuestLite } from "@/lib/lite";
import { blankWorkspace } from "@/lib/seed";
import { recommendMix, rulesScore } from "@/lib/scoring";
import { addDays, cn, draftApproval, firstName, formatDate, nextSafeThursday, uid } from "@/lib/utils";
import type { ContentPackInput, ContentPackOutput, FollowUpsInput, FollowUpsOutput } from "@/lib/ai-contracts";
import type { ContentPack, FollowUp, FollowUpOwner, Guest, Workspace } from "@/lib/types";
import { followUpTimeline, mailtoHref, segmentFor, type Heat } from "@/lib/v2";

const NOTES_TEMPLATE = `Themes
-
-
-

Who said what (private, never published)
-

Follow-up threads
- `;

const GIFT_POLICY = "Check the firm's gift and entertainment policy before sending. Many cap gifts at about $100 or ban them, and some need pre-approval.";

type TabId = "content" | "voices" | "followups" | "next";

export default function AfterPage() {
  return (
    <React.Suspense fallback={null}>
      <AfterInner />
    </React.Suspense>
  );
}

function AfterInner() {
  const ws = useWs();
  const params = useSearchParams();
  const initial = (["content", "voices", "followups", "next"] as TabId[]).find((t) => t === params.get("tab")) ?? "content";
  const [tab, setTab] = React.useState<TabId>(initial);
  // Follow in-app links such as /after?tab=followups while already on this page.
  const [seenParam, setSeenParam] = React.useState(initial);
  if (initial !== seenParam) {
    setSeenParam(initial);
    setTab(initial);
  }
  const attended = ws.guests.filter((g) => g.status === "Attended");
  const openFollowUps = ws.followUps.filter((f) => !f.done).length;
  const attendeeCount = attended.length ? attended.length + (ws.dinner.hostName.trim() ? 1 : 0) : Math.max(1, ws.dinner.seats - ws.lemonEdgeTeam.length);
  const usableQuotes = (ws.quotes ?? []).filter((q) => q.permission === "Named" || q.permission === "Anonymous").length;

  return (
    <div>
      <PageHeader step="after" ws={ws} title="After the dinner" description="Turn your notes into a content pack, turn what guests said into posts, follow up with every attendee within two weeks, and start the next invite list." />
      <Tabs value={tab} onValueChange={(v) => setTab(v as TabId)}>
        <TabsList className="mb-5 w-full sm:w-auto">
          <TabsTrigger value="content" className="flex-1 sm:flex-none">
            <span className="sm:hidden">Content</span>
            <span className="hidden sm:inline">Notes &amp; content</span>
          </TabsTrigger>
          <TabsTrigger value="voices" className="flex-1 sm:flex-none">
            <span className="sm:hidden">Quotes</span>
            <span className="hidden sm:inline">Quotes &amp; posts</span>
            {usableQuotes ? <span className="tabular ml-1.5 hidden text-ink-muted sm:inline">{usableQuotes}</span> : null}
          </TabsTrigger>
          <TabsTrigger value="followups" className="flex-1 sm:flex-none">
            Follow-ups{ws.followUps.length ? <span className="tabular ml-1.5 text-ink-muted">{openFollowUps}</span> : null}
          </TabsTrigger>
          <TabsTrigger value="next" className="flex-1 sm:flex-none">
            <span className="sm:hidden">Next</span>
            <span className="hidden sm:inline">Next dinner</span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="content">
          <ContentTab ws={ws} attendedCount={attended.length} />
        </TabsContent>
        <TabsContent value="voices">
          <VoicesTab ws={ws} attendeeCount={attendeeCount} />
        </TabsContent>
        <TabsContent value="followups">
          <FollowUpsTab ws={ws} attended={attended} />
        </TabsContent>
        <TabsContent value="next">
          <NextDinnerTab ws={ws} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Notes and content engine
 * ------------------------------------------------------------------------- */

function ContentTab({ ws, attendedCount }: { ws: Workspace; attendedCount: number }) {
  const toast = useToast();
  const [loading, setLoading] = React.useState(false);
  const pack = ws.contentPack;
  const terms = React.useMemo(() => forbiddenTerms(ws), [ws]);
  const notesReady = ws.notes.replace(/[-\s]/g, "").length >= 40;

  const generate = async () => {
    if (!notesReady) {
      toast("Add a few lines of notes first: the themes you heard and any follow-up threads.", "warning");
      return;
    }
    setLoading(true);
    const input: ContentPackInput = { dinner: toDinnerLite(ws.dinner), notes: ws.notes, forbidden: terms, attendeeCount: attendedCount ? attendedCount + (ws.dinner.hostName.trim() ? 1 : 0) : Math.max(1, ws.dinner.seats - ws.lemonEdgeTeam.length) };
    const res = await callAI<ContentPackInput, ContentPackOutput>("content-pack", input, fallbackContentPack);
    updateWorkspace((w) => {
      w.contentPack = {
        linkedin: { value: res.data.linkedin, approval: draftApproval() },
        xThread: { value: res.data.xThread, approval: draftApproval() },
        videoHooks: { value: res.data.videoHooks, approval: draftApproval() },
        hostQuote: { value: res.data.hostQuote, approval: draftApproval() },
        source: res.source,
        generatedAt: new Date().toISOString(),
      };
    });
    setLoading(false);
    toast(res.notice ?? "Content pack drafted. Review and approve each piece.", res.notice ? "warning" : "success");
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <Card className="self-start">
        <CardHeader>
          <CardTitle>Your notes</CardTitle>
          <CardDescription>Write them the same night. Themes first, then who said what, then follow-up threads.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Notice tone="neutral" icon={<Lock aria-hidden />}>
            The dinner is off the record. Nothing here was recorded. Notes are your own memory after the event.
          </Notice>
          <Label htmlFor="notes" className="sr-only">
            Notes
          </Label>
          <Textarea
            id="notes"
            rows={16}
            value={ws.notes}
            placeholder="Themes, who said what (private), follow-up threads..."
            onChange={(e) => updateWorkspace((w) => (w.notes = e.target.value))}
            className="font-[inherit] text-sm leading-relaxed"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            {!ws.notes.trim() ? (
              <Button variant="outline" size="sm" onClick={() => updateWorkspace((w) => (w.notes = NOTES_TEMPLATE))}>
                Insert note template
              </Button>
            ) : (
              <span className="tabular text-xs text-ink-muted">{ws.notes.length.toLocaleString()} characters, saved on this device</span>
            )}
            <Button onClick={generate} disabled={loading}>
              {loading ? <Spinner /> : <Sparkles aria-hidden />}
              {loading ? "Drafting content..." : pack ? "Regenerate content" : "Generate content"}
            </Button>
          </div>
          {pack ? <p className="text-xs text-ink-muted">Regenerating replaces all four pieces with new drafts.</p> : null}
        </CardContent>
      </Card>

      {pack ? (
        <ContentPackView pack={pack} terms={terms} />
      ) : (
        <EmptyState
          icon={<Megaphone />}
          title="No content yet"
          action={
            <Button onClick={generate} disabled={loading}>
              {loading ? <Spinner /> : <Sparkles aria-hidden />} Generate content
            </Button>
          }
        >
          One click turns your notes into a LinkedIn post, an X thread, three short video hooks and a quote request for the host. No guest or firm is ever named.
        </EmptyState>
      )}
    </div>
  );
}

type PieceKey = "linkedin" | "xThread" | "videoHooks" | "hostQuote";

function editPiece(mutate: (p: ContentPack) => void, key: PieceKey) {
  updateWorkspace((w) => {
    if (!w.contentPack) return;
    mutate(w.contentPack);
    w.contentPack[key].approval = draftApproval();
  });
}

function ContentPackView({ pack, terms }: { pack: ContentPack; terms: string[] }) {
  const checks = packChecks(pack, terms);
  const pending = (["linkedin", "xThread", "videoHooks", "hostQuote"] as PieceKey[]).filter((k) => pack[k].approval.state === "draft");
  const threadText = pack.xThread.value.join("\n\n");
  const hooksText = pack.videoHooks.value.map((v, i) => `Hook ${i + 1}: ${v.hook}\n${v.outline.map((o) => `- ${o}`).join("\n")}`).join("\n\n");

  return (
    <Card className="min-w-0">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>Content pack</CardTitle>
            <SourceBadge source={pack.source} />
          </div>
          {pending.length > 1 ? (
            <Button variant="outline" size="sm" onClick={() => approveAll(pending.map((k) => `content:${k}`))}>
              Approve all {pending.length}
            </Button>
          ) : null}
        </div>
        <CardDescription>Edit anything. Editing sends a piece back to draft until you approve it again. Copy to post it yourself; nothing is published from here.</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="linkedin">
          <TabsList className="mb-4 flex w-full overflow-x-auto">
            <PieceTrigger value="linkedin" label="LinkedIn" approved={pack.linkedin.approval.state === "approved"} />
            <PieceTrigger value="xThread" label="X thread" approved={pack.xThread.approval.state === "approved"} />
            <PieceTrigger value="videoHooks" label="Hooks" approved={pack.videoHooks.approval.state === "approved"} />
            <PieceTrigger value="hostQuote" label="Host" approved={pack.hostQuote.approval.state === "approved"} />
          </TabsList>

          <TabsContent value="linkedin" className="space-y-3">
            <PieceBar approval={pack.linkedin.approval} approvalKey="content:linkedin" copy={pack.linkedin.value} />
            <Label htmlFor="c-linkedin" className="sr-only">
              LinkedIn post
            </Label>
            <Textarea id="c-linkedin" rows={14} value={pack.linkedin.value} onChange={(e) => editPiece((p) => (p.linkedin.value = e.target.value), "linkedin")} className="text-sm leading-relaxed" />
            <Checks checks={checks.linkedin} />
          </TabsContent>

          <TabsContent value="xThread" className="space-y-3">
            <PieceBar approval={pack.xThread.approval} approvalKey="content:xThread" copy={threadText} />
            <ol className="space-y-2">
              {pack.xThread.value.map((post, i) => (
                <li key={i}>
                  <Label htmlFor={`c-x-${i}`} className="sr-only">
                    Post {i + 1}
                  </Label>
                  <Textarea id={`c-x-${i}`} rows={3} value={post} onChange={(e) => editPiece((p) => (p.xThread.value[i] = e.target.value), "xThread")} className="text-sm" />
                  <div className="mt-1 flex items-center justify-between text-xs">
                    <span className={cn("tabular", post.length > 280 ? "font-semibold text-danger" : "text-ink-muted")}>{post.length}/280</span>
                    <CopyButton text={post} label="Copy post" variant="ghost" />
                  </div>
                </li>
              ))}
            </ol>
            <Checks checks={checks.xThread} />
          </TabsContent>

          <TabsContent value="videoHooks" className="space-y-3">
            <PieceBar approval={pack.videoHooks.approval} approvalKey="content:videoHooks" copy={hooksText} />
            <p className="text-xs text-ink-muted">Short clips of the host or a LemonEdge speaker, 20 to 30 seconds each. Cut them in CapCut.</p>
            <div className="space-y-3">
              {pack.videoHooks.value.map((v, i) => (
                <div key={i} className="rounded-[10px] border border-line p-3">
                  <Label htmlFor={`c-hook-${i}`} className="text-xs uppercase tracking-wide text-ink-muted">
                    Hook {i + 1}
                  </Label>
                  <Input id={`c-hook-${i}`} value={v.hook} onChange={(e) => editPiece((p) => (p.videoHooks.value[i].hook = e.target.value), "videoHooks")} className="mt-1 font-semibold" />
                  <ol className="mt-2 space-y-1.5">
                    {v.outline.map((o, j) => (
                      <li key={j} className="flex items-center gap-2">
                        <span className="tabular w-4 shrink-0 text-xs text-ink-muted" aria-hidden>
                          {j + 1}
                        </span>
                        <Label htmlFor={`c-hook-${i}-${j}`} className="sr-only">
                          Hook {i + 1}, outline line {j + 1}
                        </Label>
                        <Input id={`c-hook-${i}-${j}`} value={o} onChange={(e) => editPiece((p) => (p.videoHooks.value[i].outline[j] = e.target.value), "videoHooks")} className="h-9 text-sm" />
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
            <Checks checks={checks.videoHooks} />
          </TabsContent>

          <TabsContent value="hostQuote" className="space-y-3">
            <PieceBar approval={pack.hostQuote.approval} approvalKey="content:hostQuote" copy={pack.hostQuote.value} />
            <Notice tone="brand">A private note to the host. Nothing goes public until they approve a quote, and they can stay anonymous.</Notice>
            <Label htmlFor="c-quote" className="sr-only">
              Host quote request
            </Label>
            <Textarea id="c-quote" rows={9} value={pack.hostQuote.value} onChange={(e) => editPiece((p) => (p.hostQuote.value = e.target.value), "hostQuote")} className="text-sm leading-relaxed" />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

function PieceTrigger({ value, label, approved }: { value: string; label: string; approved: boolean }) {
  return (
    <TabsTrigger value={value} className="flex-1 whitespace-nowrap px-2 sm:px-3">
      {label}
      {approved ? <CircleCheck aria-label="approved" className="ml-1 size-3.5 text-success" /> : null}
    </TabsTrigger>
  );
}

function PieceBar({ approval, approvalKey, copy }: { approval: ContentPack["linkedin"]["approval"]; approvalKey: string; copy: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <ApprovalPill approval={approval} />
      <div className="flex gap-2">
        <CopyButton text={copy} />
        <ApproveButton approvalKey={approvalKey} approval={approval} />
      </div>
    </div>
  );
}

function Checks({ checks }: { checks: ContentCheck[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 rounded-[10px] bg-surface p-3 text-xs" aria-label="Content rule checks">
      {checks.map((c) => (
        <li key={c.label} className={cn("flex items-center gap-1.5", c.ok ? "text-ink-soft" : "font-semibold text-danger")}>
          {c.ok ? <CircleCheck aria-hidden className="size-3.5 text-success" /> : <CircleAlert aria-hidden className="size-3.5" />}
          {c.label}
          {c.detail && (!c.ok || c.label.startsWith("Under")) ? <span className="font-normal text-ink-muted">({c.detail})</span> : null}
        </li>
      ))}
    </ul>
  );
}

/* ----------------------------------------------------------------------------
 * Follow-ups
 * ------------------------------------------------------------------------- */

function FollowUpsTab({ ws, attended }: { ws: Workspace; attended: Guest[] }) {
  const toast = useToast();
  const [loading, setLoading] = React.useState(false);
  const byGuest = new Map(ws.guests.map((g) => [g.id, g]));
  const pending = ws.followUps.filter((f) => f.approval.state === "draft");
  const done = ws.followUps.filter((f) => f.done).length;
  const today = new Date().toISOString().slice(0, 10);

  const generate = async () => {
    if (!attended.length) return;
    setLoading(true);
    const input: FollowUpsInput = { dinner: toDinnerLite(ws.dinner), notes: ws.notes, guests: attended.map(toGuestLite), allGuests: ws.guests.map(toGuestLite) };
    const res = await callAI<FollowUpsInput, FollowUpsOutput>("follow-ups", input, fallbackFollowUps);
    updateWorkspace((w) => {
      const prev = new Map(w.followUps.map((f) => [f.guestId, f]));
      w.followUps = res.data.followUps.map((f) => {
        const old = prev.get(f.guestId);
        return {
          id: old?.id ?? uid("fu"),
          ...f,
          dueDate: old?.dueDate ?? addDays(w.dinner.date, f.owner === "Sales" ? 7 : 14),
          done: old?.done ?? false,
          source: res.source,
          approval: draftApproval(),
        };
      });
    });
    setLoading(false);
    toast(res.notice ?? `${res.data.followUps.length} follow-ups drafted`, res.notice ? "warning" : "success");
  };

  if (!attended.length && !ws.followUps.length) {
    return (
      <EmptyState icon={<Users />} title="No attendees yet">
        Mark guests as Attended on the Guests step after the dinner, then draft one follow-up per attendee here.
      </EmptyState>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">
          One follow-up per attendee, within 14 days. Offer a guide, an intro or a peer call, never a demo. <span className="tabular font-semibold text-ink">{done}</span> of {ws.followUps.length} done.
        </p>
        <div className="flex flex-wrap gap-2">
          {pending.length > 1 ? (
            <Button variant="outline" size="sm" onClick={() => approveAll(pending.map((f) => `followup:${f.id}`))}>
              Approve all {pending.length}
            </Button>
          ) : null}
          <Button size="sm" onClick={generate} disabled={loading || !attended.length}>
            {loading ? <Spinner /> : <Sparkles aria-hidden />} {loading ? "Drafting..." : ws.followUps.length ? "Redraft follow-ups" : `Draft follow-ups (${attended.length})`}
          </Button>
        </div>
      </div>
      <TimelinePanel ws={ws} />
      <DebriefPanel ws={ws} />
      <Notice tone="warning" icon={<Gift aria-hidden />} className="mb-4">
        {GIFT_POLICY}
      </Notice>
      <h3 className="mb-3 text-base font-semibold">T+2 to 3: personal notes, one per attendee</h3>
      {ws.followUps.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {ws.followUps.map((f, i) => (
            <FollowUpCard key={f.id} f={f} index={i} g={byGuest.get(f.guestId)} overdue={!f.done && f.dueDate < today && f.dueDate >= ws.dinner.date} />
          ))}
        </div>
      ) : (
        <EmptyState icon={<Users />} title="No follow-ups yet">
          Draft them from your notes. Each one references the thread that person raised at the table.
        </EmptyState>
      )}
    </div>
  );
}

function FollowUpCard({ f, index, g, overdue }: { f: FollowUp; index: number; g?: Guest; overdue: boolean }) {
  const set = (mutate: (x: FollowUp) => void, resetApproval = false) =>
    updateWorkspace((w) => {
      const x = w.followUps[index];
      if (!x) return;
      mutate(x);
      if (resetApproval) x.approval = draftApproval();
    });
  return (
    <Card className={cn("flex flex-col p-4", f.done && "bg-surface")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold leading-snug">{g?.name ?? "Guest removed"}</p>
          {g ? (
            <p className="truncate text-xs text-ink-muted">
              {g.title}, {g.firm}
            </p>
          ) : null}
        </div>
        <RoleBadge role={g?.mixRole} relationship={g?.relationship} />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <SourceBadge source={f.source} />
        <ApprovalPill approval={f.approval} />
        {overdue ? <Badge variant="danger">Overdue</Badge> : null}
      </div>
      <p className="mt-3 text-sm">
        <span className="text-ink-muted">Thread: </span>
        {f.thread}
      </p>
      <div className="mt-3 space-y-3">
        <div>
          <Label htmlFor={`fu-note-${f.id}`} className="text-xs uppercase tracking-wide text-ink-muted">
            Note
          </Label>
          <Textarea id={`fu-note-${f.id}`} rows={10} value={f.salesNote} onChange={(e) => set((x) => (x.salesNote = e.target.value), true)} className="mt-1 text-sm leading-relaxed" />
        </div>
        <div>
          <Label htmlFor={`fu-send-${f.id}`} className="text-xs uppercase tracking-wide text-ink-muted">
            Personal send
          </Label>
          <Textarea id={`fu-send-${f.id}`} rows={2} value={f.personalSend} onChange={(e) => set((x) => (x.personalSend = e.target.value), true)} className="mt-1 text-sm" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor={`fu-owner-${f.id}`} className="text-xs uppercase tracking-wide text-ink-muted">
              Owner
            </Label>
            <Select id={`fu-owner-${f.id}`} value={f.owner} onChange={(e) => set((x) => (x.owner = e.target.value as FollowUpOwner))} className="mt-1 h-9 text-sm">
              <option>Sales</option>
              <option>Marketing</option>
              <option>Host</option>
            </Select>
          </div>
          <div>
            <Label htmlFor={`fu-due-${f.id}`} className="text-xs uppercase tracking-wide text-ink-muted">
              Due
            </Label>
            <Input id={`fu-due-${f.id}`} type="date" value={f.dueDate} onChange={(e) => set((x) => (x.dueDate = e.target.value))} className="mt-1 h-9 text-sm" />
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <Checkbox checked={f.done} onChange={(e) => set((x) => (x.done = e.target.checked))} /> Done
        </label>
        <div className="flex gap-2">
          <CopyButton text={f.salesNote} label="Copy note" />
          {f.approval.state === "approved" ? (
            <Button asChild variant="outline" size="sm">
              <a href={mailtoHref(`Following up on Thursday${g ? `, ${g.name.split(" ")[0]}` : ""}`, f.salesNote)}>
                <Mail aria-hidden /> Open in email
              </a>
            </Button>
          ) : null}
          <ApproveButton approvalKey={`followup:${f.id}`} approval={f.approval} />
        </div>
      </div>
    </Card>
  );
}

function TimelinePanel({ ws }: { ws: Workspace }) {
  const steps = followUpTimeline(ws.dinner.date);
  return (
    <Card className="mb-4 p-4">
      <p className="text-sm font-semibold">After the dinner: what happens, when, and who owns it</p>
      <ol className="mt-3 grid gap-3 md:grid-cols-5">
        {steps.map((s) => (
          <li key={s.when} className="rounded-[10px] border border-line p-3">
            <p className="tabular text-sm font-bold">{s.when}</p>
            <p className="tabular text-[11px] text-ink-muted">{formatDate(s.date, "short")} · {s.owner}</p>
            <p className="mt-1.5 text-[13px] leading-snug text-ink-soft">{s.what}</p>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function DebriefPanel({ ws }: { ws: Workspace }) {
  const invited = ws.guests.filter((g) => g.status !== "Shortlisted");
  const order = (g: Guest) => (g.status === "Attended" ? 0 : 1);
  const rows = [...invited].sort((a, b) => order(a) - order(b) || (b.score?.total ?? 0) - (a.score?.total ?? 0));
  const setHeat = (id: string, heat: Heat) =>
    updateWorkspace((w) => {
      const g = w.guests.find((x) => x.id === id);
      if (g) g.heat = heat;
    });
  const counts = rows.reduce<Record<string, number>>((a, g) => {
    const k = segmentFor(g).label;
    a[k] = (a[k] ?? 0) + 1;
    return a;
  }, {});
  return (
    <Card className="mb-6 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold">Debrief: the morning after, LemonEdge attendees mark each prospect hot, warm or cold</p>
        <p className="text-xs text-ink-muted">{Object.entries(counts).map(([k, v]) => `${v} ${k.toLowerCase()}`).join(" · ")}</p>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              <th className="py-2 pr-3">Guest</th>
              <th className="py-2 pr-3">Debrief</th>
              <th className="py-2 pr-3">Segment</th>
              <th className="py-2">Next step</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((g) => {
              const seg = segmentFor(g);
              const canHeat = g.status === "Attended" && g.relationship === "Prospect" && g.mixRole !== "Magnet";
              return (
                <tr key={g.id} className="align-top">
                  <td className="py-2 pr-3">
                    <p className="font-semibold leading-snug">{g.name}</p>
                    <p className="text-xs text-ink-muted">
                      {g.title}, {g.firm}
                    </p>
                  </td>
                  <td className="py-2 pr-3">
                    {canHeat ? (
                      <>
                        <label htmlFor={`heat-${g.id}`} className="sr-only">
                          Debrief for {g.name}
                        </label>
                        <Select id={`heat-${g.id}`} value={g.heat ?? "Warm"} onChange={(e) => setHeat(g.id, e.target.value as Heat)} className="h-8 w-24 text-sm">
                          <option>Hot</option>
                          <option>Warm</option>
                          <option>Cold</option>
                        </Select>
                      </>
                    ) : (
                      <span className="text-xs text-ink-muted">{g.status === "Attended" ? "n/a" : g.status}</span>
                    )}
                  </td>
                  <td className="py-2 pr-3">
                    <Badge variant={seg.key === "hot" ? "brand" : seg.key === "customer" || seg.key === "magnet" ? "dark" : "neutral"}>{seg.label}</Badge>
                  </td>
                  <td className="py-2 text-ink-soft">{seg.action}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/* ----------------------------------------------------------------------------
 * Next dinner
 * ------------------------------------------------------------------------- */

function candidateReason(g: Guest) {
  if (g.status === "Waitlist") return "Waitlisted";
  if (g.status === "Declined") return g.engagedWithPost ? "Declined, engaged with post" : "Declined this time";
  return "Engaged with post";
}

function NextDinnerTab({ ws }: { ws: Workspace }) {
  const router = useRouter();
  const toast = useToast();
  const state = useAppState();
  const candidates = ws.guests.filter((g) => g.status === "Declined" || g.status === "Waitlist" || (g.engagedWithPost && g.status !== "Attended" && g.status !== "Accepted"));
  const clientVoices = ws.guests.filter((g) => g.status === "Attended" && g.relationship === "Client");
  const [excluded, setExcluded] = React.useState<Set<string>>(() => new Set());
  const [bringClients, setBringClients] = React.useState(true);
  const chosen = candidates.filter((g) => !excluded.has(g.id));

  const start = () => {
    const volumes = state ? Object.values(state.workspaces).map((w) => w.dinner.volume) : [ws.dinner.volume];
    const volume = Math.max(...volumes, ws.dinner.volume) + 1;
    const d = ws.dinner;
    const dinner = {
      id: uid("dinner"),
      volume,
      name: `The Close Table, Vol. ${volume}`,
      topic: d.topic,
      topicPresetId: d.topicPresetId,
      date: nextSafeThursday(d.date, 56),
      time: d.time,
      city: d.city,
      seats: d.seats,
      budget: d.budget,
      audience: d.audience,
      hostName: "",
      hostRole: "Chief Financial Officer",
      hostFirm: "",
      stepApprovals: {},
      createdAt: new Date().toISOString(),
    };
    const pool = [...chosen, ...(bringClients ? clientVoices : [])];
    let guests: Guest[] = pool.map((g) => ({
      id: uid("g"),
      name: g.name,
      title: g.title,
      firm: g.firm,
      firmType: g.firmType,
      aumBand: g.aumBand,
      relationship: g.relationship,
      city: g.city,
      signals: [...g.signals, ...(g.engagedWithPost ? ["Engaged with our post from the last dinner"] : [])],
      notes: [g.notes, `From ${d.name}: ${candidateReason(g).toLowerCase()}.`].filter(Boolean).join(" "),
      status: "Shortlisted",
      engagedWithPost: false,
      meetingBooked: false,
      pipeline: 0,
    }));
    guests = guests.map((g) => ({ ...g, score: rulesScore(g, dinner) }));
    const next = blankWorkspace(dinner, { venues: ws.venues.map((v) => ({ ...v })), guests });
    const mix = recommendMix(next.guests, dinner.seats, next.lemonEdgeTeam.length);
    next.guests = next.guests.map((g) => ({ ...g, mixRole: mix[g.id]?.mixRole, recommended: mix[g.id]?.recommended ?? false }));
    next.lemonEdgeTeam = ws.lemonEdgeTeam.map((p) => ({ ...p }));
    addWorkspace(next);
    toast(`${dinner.name} created with ${guests.length} people already shortlisted.`);
    router.push("/plan");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Next invite list</CardTitle>
          <CardDescription>People who declined, were waitlisted or engaged with the post. A no this quarter is often a yes next quarter.</CardDescription>
        </CardHeader>
        <CardContent>
          {candidates.length ? (
            <ul className="divide-y divide-line rounded-[10px] border border-line">
              {candidates.map((g) => (
                <li key={g.id}>
                  <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 hover:bg-surface">
                    <Checkbox
                      className="mt-1"
                      checked={!excluded.has(g.id)}
                      onChange={(e) =>
                        setExcluded((s) => {
                          const n = new Set(s);
                          if (e.target.checked) n.delete(g.id);
                          else n.add(g.id);
                          return n;
                        })
                      }
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{g.name}</span>
                      <span className="block truncate text-xs text-ink-muted">
                        {g.title}, {g.firm}
                      </span>
                    </span>
                    <Badge variant={g.status === "Waitlist" ? "info" : g.status === "Declined" ? "outline" : "brand"} className="shrink-0">
                      {candidateReason(g)}
                    </Badge>
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<Users />} title="Nobody here yet">
              Guests who decline, are waitlisted or engage with the post will show up here.
            </EmptyState>
          )}
        </CardContent>
      </Card>

      <Card className="self-start">
        <CardHeader>
          <CardTitle>Start the next dinner</CardTitle>
          <CardDescription>
            Creates Vol. {ws.dinner.volume + 1} on {formatDate(nextSafeThursday(ws.dinner.date, 56))}, same city and budget, with these people shortlisted. Pick a new client host on the Plan step.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {clientVoices.length ? (
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <Checkbox className="mt-0.5" checked={bringClients} onChange={(e) => setBringClients(e.target.checked)} />
              <span>
                Bring back this dinner&apos;s {clientVoices.length} client voices
                <span className="block text-xs text-ink-muted">{clientVoices.map((c) => firstName(c.name)).join(", ")}. Prospects sit best next to a happy customer.</span>
              </span>
            </label>
          ) : null}
          <p className="tabular text-sm">
            <span className="font-semibold">{chosen.length + (bringClients ? clientVoices.length : 0)}</span> people will be shortlisted.
          </p>
          <Button onClick={start} disabled={!chosen.length && !(bringClients && clientVoices.length)} className="w-full">
            Start next dinner with these <ArrowRight aria-hidden />
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
