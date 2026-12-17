"use client";
import Link from "next/link";
import { ArrowRight, Bot, Building2, CalendarClock, Globe, MapPin, Sparkles, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { mixTargets } from "@/lib/scoring";
import { money } from "@/lib/utils";
import { CUSTOMER_ROSTER, MEMORABLE_MOMENTS, allInCost, budgetPlan, costsOf, guestCount, targetsOf } from "@/lib/v2";
import type { Workspace } from "@/lib/types";

export function CaseStudy({ ws }: { ws: Workspace }) {
  const d = ws.dinner;
  const venue = ws.venues.find((v) => v.id === d.venueId);
  const costs = costsOf(d);
  const plan = budgetPlan(d, ws.lemonEdgeTeam.length);
  const t = mixTargets(d.seats, ws.lemonEdgeTeam.length);
  const targets = targetsOf(d);
  const guests = guestCount(ws);
  const na = CUSTOMER_ROSTER.filter((c) => c.region === "North America").length;
  const venueAllIn = venue ? allInCost(venue.minSpend, costs) : 0;

  const answers = [
    {
      n: 1,
      icon: MapPin,
      q: "Where would you host it, and why?",
      href: "/venue",
      a: venue
        ? `${venue.name} (sample): a quiet private room in ${venue.neighborhood}, ${venue.capacity} seats for our ${d.seats}. ${money(venueAllIn)} all in at minimum spend, inside ${money(d.budget)}. Close to Midtown private equity offices, one table, one conversation, a serious wine list.`
        : "Pick a venue: ranked on all-in cost first (minimum spend plus tax, tip, photographer and print), then noise, location and wine.",
      points: [`Budget: ${money(plan.food)} food and wine, ${money(plan.tax + plan.tip)} tax and tip, ${money(costs.photographer)} photographer, ${money(costs.print)} print`, `${money(plan.perSeat)} a seat all in`],
    },
    {
      n: 2,
      icon: Users,
      q: "Who would you work with internally?",
      href: "/ops",
      a: "Marketing owns it end to end. North America Sales brings target accounts and owns follow-up meetings; Customer Success picks the advocates and host; an executive sponsor signs the invites and welcomes; Finance checks spend and gift policy; a product expert sits at the table.",
      points: ["Each team has one job and a date", "Sales listens at the table, no pitch"],
    },
    {
      n: 3,
      icon: Sparkles,
      q: "What would make it memorable?",
      href: "/ops",
      a: MEMORABLE_MOMENTS.map((m) => m.title).join(" · "),
      points: ["Hosted by a customer CFO, off the record", "Photos only with consent"],
    },
    {
      n: 4,
      icon: CalendarClock,
      q: "What happens after, so it leads somewhere?",
      href: "/after?tab=followups",
      a: "T+1 thank-you with \"What the table said\". T+2 to 3 a personal note per guest, set by the debrief: hot gets a 20-minute session, warm a benchmark, customers a quote ask, magnets a co-host invite. T+7 posts, T+14 insights report, T+30 results and the next invite list.",
      points: [`Targets: ${targets.meetings} meetings, ${targets.opportunities} opportunities, ${targets.coHosts} co-host, ${targets.quotes} quotes`, "Tracked on Results"],
    },
    {
      n: 5,
      icon: Globe,
      q: "What role would digital play?",
      href: "/guests",
      a: "Before: CRM and Sales Navigator to target, AI to rank and draft personal invites. During: consented photos and each guest's own question on the place card. After: segmented follow-ups, LinkedIn posts with permission, an insights report, and a results view that proves cost per meeting.",
      points: ["Digital extends one dinner to the whole market", "Names stay private"],
    },
  ];

  return (
    <section aria-labelledby="case-study" className="space-y-4">
      <h2 id="case-study" className="sr-only">
        Case study answers
      </h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {answers.map(({ n, icon: Icon, q, a, href, points }) => (
          <Card key={n} className="flex flex-col p-5">
            <div className="flex items-center gap-2">
              <span className="tabular grid size-6 place-items-center rounded-full bg-brand text-xs font-bold">{n}</span>
              <Icon className="size-4 text-ink-muted" aria-hidden />
            </div>
            <h3 className="mt-2 font-semibold leading-snug">{q}</h3>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-ink-soft">{a}</p>
            <ul className="mt-3 space-y-0.5 text-xs text-ink-muted">
              {points.map((p) => (
                <li key={p}>· {p}</li>
              ))}
            </ul>
            <Link href={href} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold underline-offset-2 hover:underline">
              See it <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </Card>
        ))}
        <Card className="flex flex-col bg-ink p-5 text-white">
          <div className="flex items-center gap-2">
            <span className="grid size-6 place-items-center rounded-full bg-brand text-ink">
              <Bot className="size-3.5" aria-hidden />
            </span>
          </div>
          <h3 className="mt-2 font-semibold leading-snug">How I used AI</h3>
          <ul className="mt-1.5 flex-1 space-y-1.5 text-sm leading-relaxed text-white/80">
            <li>Claude to pressure-test the plan against the brief and the budget.</li>
            <li>Claude Code to build this working prototype in the time.</li>
            <li>In the app: AI ranks venues and guests with a visible score, and drafts invites, one-pagers, follow-ups and posts.</li>
            <li>A human approves every draft. Nothing sends automatically.</li>
          </ul>
        </Card>
      </div>

      <Card className="grid gap-4 p-5 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Building2 className="size-4" aria-hidden /> Assumptions (editable on Plan and Event ops)
          </p>
          <ul className="mt-2 grid gap-x-6 gap-y-1 text-sm text-ink-soft sm:grid-cols-2">
            <li>
              {guests} finance leaders, host included, plus {ws.lemonEdgeTeam.length} from LemonEdge
            </li>
            <li>{money(d.budget)} all in, no gifts</li>
            <li>
              NYC tax {(costs.taxRate * 100).toFixed(3).replace(/0+$/, "")}%, tip {Math.round(costs.tipRate * 100)}%
            </li>
            <li>Photographer {money(costs.photographer)}, print {money(costs.print)}</li>
            <li>
              {CUSTOMER_ROSTER.length} customers, {na} in North America
            </li>
            <li>
              Invite about {t.inviteTarget}, keep a waitlist of 5
            </li>
          </ul>
          <p className="mt-2 text-xs text-ink-muted">Every guest, firm and venue is fictional sample data.</p>
        </div>
        <div className="rounded-[10px] bg-brand-soft p-4">
          <p className="text-sm font-semibold">What&apos;s next (v3)</p>
          <ul className="mt-1.5 space-y-1 text-sm text-ink-soft">
            <li>Two-way CRM sync for guests, meetings and pipeline</li>
            <li>Per-firm gift and hospitality limits</li>
            <li>The same loop for conference side events</li>
          </ul>
        </div>
      </Card>
    </section>
  );
}
