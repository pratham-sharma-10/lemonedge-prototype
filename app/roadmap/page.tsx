import type { Metadata } from "next";
import { BadgeCheck, Gift, Mic, RefreshCw, Radar, Truck, CalendarRange } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { Notice } from "@/components/misc";

export const metadata: Metadata = { title: "Roadmap (v2)" };

const ITEMS = [
  { icon: Truck, title: "Vendor and staffing management", body: "Track caterers, photographers, printers and on-site staff per event, with contacts, quotes, deposits and who owns each task on the night." },
  { icon: Mic, title: "Exec posts for the CGO and CEO, in their own voice", body: "Learn each executive's voice from their past posts, then draft their personal post after every dinner for them to edit and approve." },
  { icon: BadgeCheck, title: "Brand voice checker", body: "Score every draft against LemonEdge's tone and terminology before it reaches the approval queue, with suggested fixes inline." },
  { icon: Gift, title: "Gift and entertainment policy checks per firm", body: "Keep a per-firm record of gift limits and pre-approval rules, and flag any personal send or hosted dinner that would breach them." },
  { icon: RefreshCw, title: "Pipedrive two-way sync", body: "Pull guests, relationships and deal stages from Pipedrive; push attendance, follow-up tasks, meetings and influenced pipeline back." },
  { icon: CalendarRange, title: "Conference planner", body: "Apply the same plan, invite, seat and follow-up loop to side events at industry conferences, with one view across the season." },
  { icon: Radar, title: "Competitive monitoring digest", body: "A weekly digest of competitor events, content and positioning from public sources, with ideas for the next dinner topic." },
];

export default function RoadmapPage() {
  return (
    <div>
      <PageHeader title="Roadmap (v2)" description="What comes after this MVP, in rough priority order. Each item keeps the same rule: AI drafts, a human approves." />
      <Notice tone="neutral" className="mb-6">
        Not built yet. This page is a plan, not a promise.
      </Notice>
      <ol className="grid gap-4 md:grid-cols-2">
        {ITEMS.map(({ icon: Icon, title, body }, i) => (
          <li key={title}>
            <Card className="flex h-full gap-4 p-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-ink" aria-hidden>
                <Icon className="size-5" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">v2.{i + 1}</p>
                <h2 className="mt-0.5 font-semibold">{title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">{body}</p>
              </div>
            </Card>
          </li>
        ))}
      </ol>
    </div>
  );
}
