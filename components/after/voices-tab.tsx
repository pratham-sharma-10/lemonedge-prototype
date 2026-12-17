"use client";
import * as React from "react";
import { CircleAlert, CircleCheck, Inbox, Lock, MessageSquareQuote, Plus, Quote, Send, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox, Label, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApprovalPill, ApproveButton } from "@/components/approval";
import { SourceBadge } from "@/components/ai-status";
import { CopyButton } from "@/components/copy-button";
import { EmptyState, Notice, Spinner } from "@/components/misc";
import { useToast } from "@/components/toast";
import { updateWorkspace } from "@/lib/store";
import { approveAll, callAI } from "@/lib/actions";
import type { ContentCheck } from "@/lib/content-rules";
import type { GatherQuotesInput, GatherQuotesOutput, QuotePostsInput, QuotePostsOutput } from "@/lib/ai-contracts";
import type { ApprovalStatus, QuoteKind, QuotePermission, SocialPosts, VoiceQuote, Workspace } from "@/lib/types";
import { cn, draftApproval, firstName, uid } from "@/lib/utils";
import {
  PERMISSIONS,
  attributionFor,
  blocking,
  fallbackGatherQuotes,
  fallbackQuotePosts,
  isUsable,
  mergeQuotes,
  personalizeAsk,
  quotePeople,
  quotePostsInput,
  socialChecks,
  testimonialAskTemplate,
} from "@/lib/voices";

const REPLIES_FORMAT = `From: [Guest name]
[Paste their thank-you email or message here]

Feedback form
Q: What was most useful about the evening?
A: [Their answer]
Q: May we quote you anonymously?
A: Yes`;

type PostKey = "linkedin" | "x" | "carousel";

export function VoicesTab({ ws, attendeeCount }: { ws: Workspace; attendeeCount: number }) {
  const quotes = ws.quotes ?? [];
  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-6">
          <GatherCard ws={ws} />
          <AskCard ws={ws} />
        </div>
        <QuoteBank ws={ws} quotes={quotes} attendeeCount={attendeeCount} />
      </div>
      {ws.socialPosts ? <PostsView ws={ws} posts={ws.socialPosts} /> : null}
    </div>
  );
}

/* --------------------------------- Gather -------------------------------- */

function GatherCard({ ws }: { ws: Workspace }) {
  const toast = useToast();
  const [loading, setLoading] = React.useState(false);
  const replies = ws.replies ?? "";

  const gather = async () => {
    if (!replies.trim() && !ws.notes.trim()) {
      toast("Paste a few thank-you replies or feedback answers first, or add notes on the Notes & content tab.", "warning");
      return;
    }
    setLoading(true);
    const input: GatherQuotesInput = {
      notes: ws.notes,
      replies,
      people: quotePeople(ws).map((p) => ({ id: p.id, name: p.name, title: p.title, firm: p.firm })),
    };
    const res = await callAI<GatherQuotesInput, GatherQuotesOutput>("gather-quotes", input, fallbackGatherQuotes);
    let added = 0;
    updateWorkspace((w) => {
      const merged = mergeQuotes(w.quotes ?? [], res.data.quotes, () => uid("q"));
      w.quotes = merged.quotes;
      added = merged.added;
    });
    setLoading(false);
    if (res.notice) toast(res.notice, "warning");
    else toast(added ? `Found ${added} new quote${added === 1 ? "" : "s"}. Check the permission on each one.` : "No new quotes found. Everything here is already in the bank.", added ? "success" : "info");
  };

  return (
    <Card className="self-start">
      <CardHeader>
        <CardTitle>
          <span className="mr-2 inline-grid size-6 place-items-center rounded-full bg-brand text-xs font-bold" aria-hidden>
            1
          </span>
          Gather what guests said
        </CardTitle>
        <CardDescription>Paste thank-you replies and feedback-form answers. Close Table pulls out quotable lines, works out who said them and reads how each person said we may use their words. Your notes are read too.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Notice tone="neutral" icon={<Lock aria-hidden />}>
          What was said at the table stays off the record, so those points are only ever shared without a name. A testimonial about the evening itself is different: with written permission, a guest can be named.
        </Notice>
        <Label htmlFor="replies" className="sr-only">
          Replies and feedback
        </Label>
        <Textarea
          id="replies"
          rows={11}
          value={replies}
          placeholder={"From: Guest name\nTheir thank-you message...\n\nFeedback form\nQ: ...\nA: ..."}
          onChange={(e) => updateWorkspace((w) => (w.replies = e.target.value))}
          className="text-sm leading-relaxed"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!replies.trim() ? (
            <Button variant="outline" size="sm" onClick={() => updateWorkspace((w) => (w.replies = REPLIES_FORMAT))}>
              Insert format
            </Button>
          ) : (
            <span className="flex items-center gap-1.5 text-xs text-ink-muted">
              <Inbox aria-hidden className="size-3.5" /> Replies + your notes
            </span>
          )}
          <Button onClick={gather} disabled={loading}>
            {loading ? <Spinner /> : <Sparkles aria-hidden />}
            {loading ? "Gathering..." : "Gather quotes"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/* --------------------------- Ask for testimonials ------------------------ */

function AskCard({ ws }: { ws: Workspace }) {
  const toast = useToast();
  const ask = ws.testimonialAsk;
  const quotes = ws.quotes ?? [];
  const attendees = ws.guests.filter((g) => g.status === "Attended");
  const heardFrom = new Set(quotes.filter((q) => q.kind === "Testimonial" && q.origin !== "Notes").map((q) => q.guestId));
  const toAsk = attendees.filter((g) => !heardFrom.has(g.id));

  if (!ask) {
    return (
      <Card className="self-start">
        <CardHeader>
          <CardTitle>Ask for a line about the evening</CardTitle>
          <CardDescription>Most guests will not volunteer a testimonial. A short, polite ask the week after works better, with a clear choice of how they are credited.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            onClick={() => {
              updateWorkspace((w) => (w.testimonialAsk = { value: testimonialAskTemplate(w), approval: draftApproval() }));
              toast("Request drafted. Review it, approve it, then copy one per guest.");
            }}
          >
            <MessageSquareQuote aria-hidden /> Draft the request
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="self-start">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Ask for a line about the evening</CardTitle>
          <ApprovalPill approval={ask.approval} />
        </div>
        <CardDescription>One email, personalized per guest when you copy it. Send it yourself; nothing is sent from here.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Label htmlFor="ask" className="sr-only">
          Testimonial request
        </Label>
        <Textarea
          id="ask"
          rows={10}
          value={ask.value}
          onChange={(e) =>
            updateWorkspace((w) => {
              if (!w.testimonialAsk) return;
              w.testimonialAsk.value = e.target.value;
              w.testimonialAsk.approval = draftApproval();
            })
          }
          className="text-sm leading-relaxed"
        />
        <div className="flex justify-end">
          <ApproveButton approvalKey="ask:testimonial" approval={ask.approval} />
        </div>
        {toAsk.length ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Not heard from yet ({toAsk.length})</p>
            <ul className="flex flex-wrap gap-2">
              {toAsk.map((g) => (
                <li key={g.id}>
                  <CopyButton text={personalizeAsk(ask.value, g.name)} label={`Copy for ${firstName(g.name)}`} variant="subtle" />
                </li>
              ))}
            </ul>
            {ask.approval.state !== "approved" ? <p className="mt-2 text-xs text-ink-muted">Approve the request before sending it.</p> : null}
          </div>
        ) : (
          <p className="text-xs text-ink-muted">You have a reply from every attendee.</p>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------- Quote bank ------------------------------ */

function editQuote(id: string, mutate: (q: VoiceQuote) => void) {
  updateWorkspace((w) => {
    const q = w.quotes?.find((x) => x.id === id);
    if (q) mutate(q);
  });
}

function QuoteBank({ ws, quotes, attendeeCount }: { ws: Workspace; quotes: VoiceQuote[]; attendeeCount: number }) {
  const toast = useToast();
  const [loading, setLoading] = React.useState(false);
  const [filter, setFilter] = React.useState<"all" | QuoteKind>("all");
  const people = quotePeople(ws);
  const usable = quotes.filter(isUsable);
  const selected = usable.filter((q) => q.selected);
  const askFirst = quotes.filter((q) => q.permission === "Ask first").length;
  const shown = quotes.filter((q) => filter === "all" || q.kind === filter);

  const generate = async () => {
    const { input, used } = quotePostsInput(ws, attendeeCount);
    if (!used.length) {
      toast("Tick at least one quote that has permission.", "warning");
      return;
    }
    setLoading(true);
    const res = await callAI<QuotePostsInput, QuotePostsOutput>("quote-posts", input, fallbackQuotePosts);
    updateWorkspace((w) => {
      w.socialPosts = {
        quoteIds: used.map((q) => q.id),
        linkedin: { value: res.data.linkedin, approval: draftApproval() },
        x: { value: res.data.x, approval: draftApproval() },
        carousel: { value: res.data.carousel, approval: draftApproval() },
        source: res.source,
        generatedAt: new Date().toISOString(),
      };
    });
    setLoading(false);
    toast(res.notice ?? "Posts drafted from your quotes. Review and approve each one.", res.notice ? "warning" : "success");
    requestAnimationFrame(() => document.getElementById("quote-posts")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const addByHand = (kind: QuoteKind) =>
    updateWorkspace((w) => {
      w.quotes = [
        ...(w.quotes ?? []),
        { id: uid("q"), text: "", kind, origin: "Added by hand", permission: kind === "Insight" ? "Anonymous" : "Ask first", selected: false },
      ];
    });

  return (
    <Card className="min-w-0 self-start">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>
            <span className="mr-2 inline-grid size-6 place-items-center rounded-full bg-brand text-xs font-bold" aria-hidden>
              2
            </span>
            Quote bank
          </CardTitle>
          {quotes.length ? (
            <span className="tabular text-xs text-ink-muted">
              {quotes.length} quotes, {usable.length} with permission, {selected.length} picked
            </span>
          ) : null}
        </div>
        <CardDescription>Every quote keeps the guest&apos;s permission next to it. Only quotes with permission can be picked, and the credit line is set here, not by the AI.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {quotes.length ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1" role="group" aria-label="Filter quotes">
                {(["all", "Testimonial", "Insight"] as const).map((f) => (
                  <Button key={f} size="sm" variant={filter === f ? "dark" : "ghost"} onClick={() => setFilter(f)} aria-pressed={filter === f}>
                    {f === "all" ? "All" : f === "Testimonial" ? "Testimonials" : "Table insights"}
                  </Button>
                ))}
              </div>
              {askFirst ? (
                <Badge variant="warning">
                  <CircleAlert aria-hidden /> {askFirst} waiting on permission
                </Badge>
              ) : null}
            </div>
            <ul className="space-y-3">
              {shown.map((q) => (
                <QuoteRow key={q.id} q={q} people={people} />
              ))}
            </ul>
          </>
        ) : (
          <EmptyState icon={<Quote />} title="No quotes yet">
            Paste replies on the left and click Gather quotes. Points from your notes come in as anonymous table insights.
          </EmptyState>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={() => addByHand("Testimonial")}>
              <Plus aria-hidden /> Testimonial
            </Button>
            <Button variant="ghost" size="sm" onClick={() => addByHand("Insight")}>
              <Plus aria-hidden /> Table insight
            </Button>
          </div>
          <Button onClick={generate} disabled={loading || !selected.length}>
            {loading ? <Spinner /> : <Send aria-hidden />}
            {loading ? "Drafting posts..." : ws.socialPosts ? `Redraft posts from ${selected.length}` : `Turn ${selected.length || ""} into posts`}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

const PERMISSION_TONE: Record<QuotePermission, "success" | "warning" | "danger" | "info"> = {
  Named: "success",
  Anonymous: "info",
  "Ask first": "warning",
  "Do not use": "danger",
};

function QuoteRow({ q, people }: { q: VoiceQuote; people: ReturnType<typeof quotePeople> }) {
  const credit = attributionFor(q, people);
  const usable = isUsable(q);
  const isInsight = q.kind === "Insight";
  const verbatim = q.kind === "Testimonial" && q.origin !== "Added by hand";
  return (
    <li className={cn("rounded-[10px] border p-3", q.selected && usable ? "border-ink bg-brand-soft/40" : "border-line")}>
      <div className="flex items-start gap-3">
        <Checkbox
          aria-label={`Use this quote in posts`}
          checked={q.selected && usable}
          disabled={!usable || !q.text.trim()}
          onChange={(e) => editQuote(q.id, (x) => (x.selected = e.target.checked))}
          className="mt-1"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={isInsight ? "neutral" : "soft"}>{isInsight ? "Table insight" : "Testimonial"}</Badge>
            <Badge variant="outline">{q.origin === "Notes" ? "From your notes" : q.origin}</Badge>
            <Badge variant={PERMISSION_TONE[q.permission]}>{isInsight ? "No name, always" : q.permission}</Badge>
          </div>
          {verbatim ? (
            <blockquote className="text-sm leading-relaxed text-ink">&ldquo;{q.text}&rdquo;</blockquote>
          ) : (
            <>
              <Label htmlFor={`qt-${q.id}`} className="sr-only">
                Quote text
              </Label>
              <Textarea id={`qt-${q.id}`} rows={2} value={q.text} placeholder={isInsight ? "The point, in one plain sentence" : "Their exact words"} onChange={(e) => editQuote(q.id, (x) => (x.text = e.target.value))} className="min-h-0 text-sm" />
            </>
          )}
          {q.permissionNote ? <p className="text-xs italic text-ink-muted">{q.permissionNote}</p> : null}
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <Label htmlFor={`qp-${q.id}`} className="text-xs text-ink-muted">
                Who said it
              </Label>
              <Select id={`qp-${q.id}`} value={q.guestId ?? ""} onChange={(e) => editQuote(q.id, (x) => (x.guestId = e.target.value || undefined))} className="mt-1 h-9 text-sm">
                <option value="">Unknown</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id === "host" ? `${p.name} (host)` : p.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor={`qm-${q.id}`} className="text-xs text-ink-muted">
                Permission
              </Label>
              {isInsight ? (
                <p id={`qm-${q.id}`} className="mt-1 flex h-9 items-center text-sm text-ink-soft">
                  Chatham House: never named
                </p>
              ) : (
                <Select
                  id={`qm-${q.id}`}
                  value={q.permission}
                  onChange={(e) =>
                    editQuote(q.id, (x) => {
                      x.permission = e.target.value as QuotePermission;
                      if (!isUsable(x)) x.selected = false;
                    })
                  }
                  className="mt-1 h-9 text-sm"
                >
                  {PERMISSIONS.map((p) => (
                    <option key={p.value} value={p.value} title={p.hint}>
                      {p.label}
                    </option>
                  ))}
                </Select>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className={cn("text-xs", credit ? "text-ink-soft" : "font-semibold text-warning")}>
              {credit ? (
                <>
                  Credit: <span className="font-semibold text-ink">{credit}</span>
                </>
              ) : q.permission === "Do not use" ? (
                "They asked us not to share this. It stays in the bank for your records only."
              ) : (
                "Not usable yet. Ask how they would like to be credited."
              )}
            </p>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Delete quote"
              onClick={() => updateWorkspace((w) => (w.quotes = (w.quotes ?? []).filter((x) => x.id !== q.id)))}
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
        </div>
      </div>
    </li>
  );
}

/* ---------------------------------- Posts -------------------------------- */

function editPost(key: PostKey, mutate: (p: SocialPosts) => void) {
  updateWorkspace((w) => {
    if (!w.socialPosts) return;
    mutate(w.socialPosts);
    w.socialPosts[key].approval = draftApproval();
  });
}

function PostsView({ ws, posts }: { ws: Workspace; posts: SocialPosts }) {
  const people = quotePeople(ws);
  const used = (ws.quotes ?? []).filter((q) => posts.quoteIds.includes(q.id));
  const cards = used.filter((q) => isUsable(q) && q.text.trim());
  const checks = {
    linkedin: socialChecks(ws, posts.linkedin.value, { maxChars: 1300 }),
    x: socialChecks(ws, posts.x.value, { maxChars: 280 }),
    carousel: socialChecks(ws, posts.carousel.value.join("\n")),
  };
  const pending = (["linkedin", "x", "carousel"] as PostKey[]).filter((k) => posts[k].approval.state === "draft" && !blocking(checks[k]));
  const carouselText = posts.carousel.value.map((s, i) => `Slide ${i + 1}: ${s}`).join("\n\n");

  return (
    <Card id="quote-posts" className="min-w-0 scroll-mt-24">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>
              <span className="mr-2 inline-grid size-6 place-items-center rounded-full bg-brand text-xs font-bold" aria-hidden>
                3
              </span>
              Posts from your quotes
            </CardTitle>
            <SourceBadge source={posts.source} />
          </div>
          {pending.length > 1 ? (
            <Button variant="outline" size="sm" onClick={() => approveAll(pending.map((k) => `social:${k}`))}>
              Approve all {pending.length}
            </Button>
          ) : null}
        </div>
        <CardDescription>Built from {used.length} quote{used.length === 1 ? "" : "s"}. Edit anything; editing sends a post back to draft. A post cannot be approved while a check below is red.</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="linkedin">
          <TabsList className="mb-4 flex w-full overflow-x-auto sm:w-auto">
            <PostTrigger value="linkedin" label="LinkedIn" approval={posts.linkedin.approval} />
            <PostTrigger value="x" label="X post" approval={posts.x.approval} />
            <PostTrigger value="carousel" label="Carousel" approval={posts.carousel.approval} />
            <TabsTrigger value="cards" className="flex-1 whitespace-nowrap px-2 sm:px-3">
              Quote cards
            </TabsTrigger>
          </TabsList>

          <TabsContent value="linkedin" className="space-y-3">
            <PostBar approval={posts.linkedin.approval} approvalKey="social:linkedin" copy={posts.linkedin.value} checks={checks.linkedin} />
            <Label htmlFor="s-linkedin" className="sr-only">
              LinkedIn post
            </Label>
            <Textarea id="s-linkedin" rows={16} value={posts.linkedin.value} onChange={(e) => editPost("linkedin", (p) => (p.linkedin.value = e.target.value))} className="text-sm leading-relaxed" />
            <PostChecks checks={checks.linkedin} />
          </TabsContent>

          <TabsContent value="x" className="space-y-3">
            <PostBar approval={posts.x.approval} approvalKey="social:x" copy={posts.x.value} checks={checks.x} />
            <Label htmlFor="s-x" className="sr-only">
              X post
            </Label>
            <Textarea id="s-x" rows={4} value={posts.x.value} onChange={(e) => editPost("x", (p) => (p.x.value = e.target.value))} className="text-sm" />
            <p className={cn("tabular text-xs", posts.x.value.length > 280 ? "font-semibold text-danger" : "text-ink-muted")}>{posts.x.value.length}/280</p>
            <PostChecks checks={checks.x} />
          </TabsContent>

          <TabsContent value="carousel" className="space-y-3">
            <PostBar approval={posts.carousel.approval} approvalKey="social:carousel" copy={carouselText} checks={checks.carousel} />
            <p className="text-xs text-ink-muted">One slide per line of text, for a LinkedIn document post. Design the slides in your usual tool.</p>
            <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {posts.carousel.value.map((s, i) => (
                <li key={i} className={cn("flex aspect-square flex-col rounded-[10px] p-4", i === 0 ? "bg-brand" : i === posts.carousel.value.length - 1 ? "bg-ink text-white" : "border border-line bg-white")}>
                  <span className={cn("tabular mb-2 text-xs font-semibold", i === posts.carousel.value.length - 1 ? "text-white/60" : "text-ink-muted")}>
                    {i + 1}/{posts.carousel.value.length}
                  </span>
                  <Label htmlFor={`s-c-${i}`} className="sr-only">
                    Slide {i + 1}
                  </Label>
                  <textarea
                    id={`s-c-${i}`}
                    value={s}
                    onChange={(e) => editPost("carousel", (p) => (p.carousel.value[i] = e.target.value))}
                    className={cn("flex-1 resize-none bg-transparent text-[15px] font-semibold leading-snug focus-visible:outline-2", i === posts.carousel.value.length - 1 ? "text-white" : "text-ink")}
                  />
                </li>
              ))}
            </ol>
            <PostChecks checks={checks.carousel} />
          </TabsContent>

          <TabsContent value="cards" className="space-y-3">
            <p className="text-xs text-ink-muted">One card per quote, ready to recreate as an image. Credits follow each guest&apos;s permission.</p>
            {cards.length ? (
              <ul className="grid gap-3 md:grid-cols-2">
                {cards.map((q, i) => {
                  const credit = attributionFor(q, people) ?? "";
                  const dark = i % 2 === 1;
                  return (
                    <li key={q.id} className={cn("flex flex-col justify-between gap-4 rounded-[10px] p-5", dark ? "bg-ink text-white" : "bg-brand text-ink")}>
                      <Quote aria-hidden className={cn("size-6", dark ? "text-brand" : "text-ink")} />
                      <p className="text-lg font-bold leading-snug">&ldquo;{q.text}&rdquo;</p>
                      <div className="flex items-end justify-between gap-3">
                        <p className={cn("text-sm", dark ? "text-white/80" : "text-ink/75")}>{credit}</p>
                        <CopyButton text={`"${q.text}"\n${credit}`} label="Copy" variant={dark ? "subtle" : "outline"} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">No usable quotes in this set.</p>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

function PostTrigger({ value, label, approval }: { value: string; label: string; approval: ApprovalStatus }) {
  return (
    <TabsTrigger value={value} className="flex-1 whitespace-nowrap px-2 sm:px-3">
      {label}
      {approval.state === "approved" ? <CircleCheck aria-label="approved" className="ml-1 size-3.5 text-success" /> : null}
    </TabsTrigger>
  );
}

function PostBar({ approval, approvalKey, copy, checks }: { approval: ApprovalStatus; approvalKey: string; copy: string; checks: ContentCheck[] }) {
  const blocked = blocking(checks);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <ApprovalPill approval={approval} />
      <div className="flex gap-2">
        <CopyButton text={copy} />
        <ApproveButton approvalKey={approvalKey} approval={approval} blockedReason={blocked ? "Fix the red checks before approving" : undefined} />
      </div>
    </div>
  );
}

function PostChecks({ checks }: { checks: ContentCheck[] }) {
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
