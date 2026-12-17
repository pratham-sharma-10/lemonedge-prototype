"use client";
import * as React from "react";
import { Mail, Pencil, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { ApprovalPill, ApproveButton } from "@/components/approval";
import { SourceBadge } from "@/components/ai-status";
import { CopyButton } from "@/components/copy-button";
import { EmptyState, SectionTitle, Spinner } from "@/components/misc";
import { useToast } from "@/components/toast";
import { updateWorkspace } from "@/lib/store";
import { approveAll, callAI } from "@/lib/actions";
import { fallbackInviteDrafts } from "@/lib/fallbacks";
import { toDinnerLite, toGuestLite } from "@/lib/lite";
import { cn, draftApproval } from "@/lib/utils";
import type { InviteDraftInput, InviteDraftOutput } from "@/lib/ai-contracts";
import type { Guest, Workspace } from "@/lib/types";

const INVITED = new Set(["Invited", "Accepted", "Declined", "Waitlist", "Attended"]);

export function InviteDrafts({ ws }: { ws: Workspace }) {
  const toast = useToast();
  const [loading, setLoading] = React.useState(false);
  const [showAll, setShowAll] = React.useState(false);
  const invited = ws.guests.filter((g) => INVITED.has(g.status)).sort((a, b) => (b.score?.total ?? 0) - (a.score?.total ?? 0));
  const missing = invited.filter((g) => !g.inviteDraft);
  const drafts = invited.filter((g) => g.inviteDraft);
  const pending = drafts.filter((g) => g.inviteDraft?.approval.state === "draft");
  // Pending drafts first, then the rest.
  const ordered = [...pending, ...drafts.filter((g) => g.inviteDraft?.approval.state !== "draft")];
  const visible = showAll ? ordered : ordered.slice(0, 4);

  const generate = async (targets: Guest[]) => {
    if (!targets.length) return;
    setLoading(true);
    const peers = ws.guests.filter((g) => g.status === "Accepted" || g.status === "Attended").slice(0, 4);
    const res = await callAI<InviteDraftInput, InviteDraftOutput>(
      "invite-draft",
      { dinner: toDinnerLite(ws.dinner), guests: targets.map(toGuestLite), confirmedPeers: peers.map((p) => ({ id: p.id, name: p.name, title: p.title, firm: p.firm })) },
      fallbackInviteDrafts,
    );
    updateWorkspace((w) => {
      for (const d of res.data.drafts) {
        const g = w.guests.find((x) => x.id === d.guestId);
        if (g) g.inviteDraft = { subject: d.subject, body: d.body, source: res.source, approval: draftApproval() };
      }
    });
    setLoading(false);
    toast(res.notice ?? `${res.data.drafts.length} invite draft${res.data.drafts.length === 1 ? "" : "s"} ready for review`, res.notice ? "warning" : "success");
  };

  return (
    <section>
      <SectionTitle
        id="invites"
        description="Short, personal emails in the host's voice: the topic, the date, two or three confirmed peers, off the record, no pitch. Sending only copies the text."
        action={
          <div className="flex flex-wrap gap-2">
            {pending.length > 1 ? (
              <Button variant="outline" size="sm" onClick={() => approveAll(pending.map((g) => `invite:${g.id}`))}>
                Approve all {pending.length}
              </Button>
            ) : null}
            <Button size="sm" onClick={() => generate(missing.length ? missing : invited)} disabled={loading || !invited.length}>
              {loading ? <Spinner /> : <Sparkles aria-hidden />} {loading ? "Drafting..." : missing.length ? `Draft ${missing.length} invite${missing.length === 1 ? "" : "s"}` : "Redraft all invites"}
            </Button>
          </div>
        }
      >
        Invite drafts
      </SectionTitle>
      {!invited.length ? (
        <EmptyState icon={<Mail />} title="No one invited yet">
          Set a guest&apos;s status to Invited, or use Invite recommended above, then draft the emails here.
        </EmptyState>
      ) : !drafts.length ? (
        <EmptyState icon={<Mail />} title={`${invited.length} invited, no drafts yet`} action={<Button size="sm" onClick={() => generate(invited)} disabled={loading}><Sparkles aria-hidden /> Draft invites</Button>} />
      ) : (
        <div className="space-y-3">
          {visible.map((g) => (
            <InviteCard key={g.id} g={g} />
          ))}
          {ordered.length > 4 ? (
            <Button variant="ghost" size="sm" onClick={() => setShowAll((s) => !s)}>
              {showAll ? "Show fewer" : `Show all ${ordered.length} drafts`}
            </Button>
          ) : null}
        </div>
      )}
    </section>
  );
}

function InviteCard({ g }: { g: Guest }) {
  const [editing, setEditing] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);
  const d = g.inviteDraft!;
  const edit = (patch: { subject?: string; body?: string }) =>
    updateWorkspace((w) => {
      const x = w.guests.find((y) => y.id === g.id);
      if (x?.inviteDraft) {
        Object.assign(x.inviteDraft, patch);
        x.inviteDraft.approval = draftApproval();
      }
    });
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold">To {g.name}</p>
        <span className="text-xs text-ink-muted">
          {g.title}, {g.firm} · {g.status}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <SourceBadge source={d.source} />
          <ApprovalPill approval={d.approval} />
        </div>
      </div>
      {editing ? (
        <div className="mt-3 space-y-2">
          <label htmlFor={`subj-${g.id}`} className="text-xs font-semibold text-ink-muted">
            Subject
          </label>
          <Input id={`subj-${g.id}`} value={d.subject} onChange={(e) => edit({ subject: e.target.value })} />
          <label htmlFor={`body-${g.id}`} className="text-xs font-semibold text-ink-muted">
            Body
          </label>
          <Textarea id={`body-${g.id}`} value={d.body} onChange={(e) => edit({ body: e.target.value })} className="min-h-72 text-sm" />
        </div>
      ) : (
        <div className="mt-3 rounded-lg bg-surface/60 p-3">
          <p className="text-sm font-semibold">Subject: {d.subject}</p>
          <p className={cn("mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-soft", !expanded && "line-clamp-4")}>{d.body}</p>
          <button type="button" className="mt-1 text-xs font-semibold text-info-ink underline-offset-2 hover:underline" onClick={() => setExpanded((x) => !x)} aria-expanded={expanded}>
            {expanded ? "Show less" : "Show full email"}
          </button>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setEditing((e) => !e)}>
          <Pencil aria-hidden /> {editing ? "Done editing" : "Edit"}
        </Button>
        <CopyButton text={`Subject: ${d.subject}\n\n${d.body}`} label="Copy email" />
        <ApproveButton approvalKey={`invite:${g.id}`} approval={d.approval} />
      </div>
    </Card>
  );
}
