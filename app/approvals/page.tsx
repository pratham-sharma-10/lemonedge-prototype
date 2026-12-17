"use client";
import Link from "next/link";
import { ArrowRight, CheckCheck, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { EmptyState, Notice } from "@/components/misc";
import { useToast } from "@/components/toast";
import { useWs } from "@/lib/use-ws";
import { approve, approveAll } from "@/lib/actions";
import { pendingApprovals, type PendingApproval } from "@/lib/selectors";

const GROUPS: { prefix: string; title: string }[] = [
  { prefix: "sharpened", title: "Plan" },
  { prefix: "venueRanking", title: "Venue" },
  { prefix: "invite:", title: "Invites" },
  { prefix: "brief:", title: "Guest one-pagers" },
  { prefix: "content:", title: "Content pack" },
  { prefix: "ask:", title: "Testimonial request" },
  { prefix: "social:", title: "Quotes & posts" },
  { prefix: "followup:", title: "Follow-ups" },
];

export default function ApprovalsPage() {
  const ws = useWs();
  const toast = useToast();
  const items = pendingApprovals(ws);
  const groups = GROUPS.map((g) => ({ ...g, items: items.filter((i) => i.key.startsWith(g.prefix)) })).filter((g) => g.items.length);

  return (
    <div>
      <PageHeader title="Approvals" description="Every AI draft waits here until a human approves it. Approving marks it ready to send. Nothing sends automatically: you copy it or open it in your own email.">
        {items.length > 1 ? (
          <Button
            variant="dark"
            size="sm"
            onClick={() => {
              approveAll(items.map((i) => i.key));
              toast(`${items.length} drafts approved by Pratham`);
            }}
          >
            <CheckCheck aria-hidden /> Approve all {items.length}
          </Button>
        ) : null}
      </PageHeader>
      <Notice tone="brand" className="mb-6">
        Read before you approve. Approve all is here for speed in a demo; in real use, open each draft first.
      </Notice>
      {items.length ? (
        <div className="space-y-8">
          {groups.map((g) => (
            <section key={g.prefix} aria-labelledby={`grp-${g.prefix}`}>
              <h2 id={`grp-${g.prefix}`} className="mb-3 text-sm font-semibold uppercase tracking-[0.12em] text-ink-muted">
                {g.title} <span className="tabular">({g.items.length})</span>
              </h2>
              <Card className="divide-y divide-line">
                {g.items.map((i) => (
                  <Row key={i.key} item={i} onApprove={() => { approve(i.key); toast("Approved. Marked ready to send."); }} />
                ))}
              </Card>
            </section>
          ))}
        </div>
      ) : (
        <EmptyState icon={<Inbox />} title="Nothing waiting" action={<Button asChild variant="outline"><Link href="/">Back to overview</Link></Button>}>
          Every draft for this dinner is approved. New AI drafts will appear here.
        </EmptyState>
      )}
    </div>
  );
}

function Row({ item, onApprove }: { item: PendingApproval; onApprove: () => void }) {
  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold">{item.label}</p>
        <p className="truncate text-sm text-ink-muted">{item.detail}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href={item.href}>
            Review <ArrowRight aria-hidden />
          </Link>
        </Button>
        <Button size="sm" onClick={onApprove}>
          Approve
        </Button>
      </div>
    </div>
  );
}
