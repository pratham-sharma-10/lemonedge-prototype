"use client";
import Link from "next/link";
import { ArrowRight, CalendarDays, Inbox, MapPin, RotateCcw, SlidersHorizontal, TriangleAlert, UserRound, Users, Wallet } from "lucide-react";
import { CaseStudy } from "@/components/case-study";
import { guestCount } from "@/lib/v2";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Notice, Stat } from "@/components/misc";
import { StepBadge } from "@/components/step-badge";
import { useToast } from "@/components/toast";
import { useWs } from "@/lib/use-ws";
import { loadSampleDinner } from "@/lib/store";
import { STEPS, metrics, pendingApprovals, stepStatus } from "@/lib/selectors";
import { formatDate, formatTime, money, pct, quarterEndWarning } from "@/lib/utils";

export default function OverviewPage() {
  const ws = useWs();
  const toast = useToast();
  const d = ws.dinner;
  const m = metrics(ws);
  const venue = ws.venues.find((v) => v.id === d.venueId);
  const warning = quarterEndWarning(d.date);
  const pending = pendingApprovals(ws);
  const approvedSteps = STEPS.filter((s) => stepStatus(ws, s.id) === "Approved").length;
  const nextStep = STEPS.find((s) => stepStatus(ws, s.id) !== "Approved");
  const guests = guestCount(ws);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Case study · Close Table v2</p>
          <h1 className="headline-dot mt-2 text-[28px] font-extrabold leading-tight tracking-tight md:text-[36px]">
            {guests} private equity finance leaders, {d.city || "New York"}, {money(d.budget)} all in
          </h1>
          <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-ink-soft">The answers to the five questions, each linked to the screen that does the work. Change the guests or budget on Plan and every number here updates.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="primary">
            <Link href="/plan">
              <SlidersHorizontal aria-hidden /> Change inputs
            </Link>
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              loadSampleDinner();
              toast("Sample dinner loaded");
            }}
          >
            <RotateCcw aria-hidden /> Reset sample
          </Button>
        </div>
      </div>

      <CaseStudy ws={ws} />

      {m.meetings > 0 || m.pipeline > 0 ? (
        <Link
          href="/results"
          className="group grid grid-cols-2 gap-x-4 gap-y-4 rounded-[10px] bg-ink px-5 py-5 text-white sm:grid-cols-[repeat(4,minmax(0,1fr))_auto] sm:items-center"
          aria-label={`Results: ${money(m.budgetUsed)} spent, ${m.attended} attended, ${m.meetings} meetings, ${money(m.pipeline)} pipeline. Open full results.`}
        >
          <RoiFigure label="Spent" value={money(m.budgetUsed, { compact: true })} />
          <RoiFigure label="Attended" value={String(m.attended)} />
          <RoiFigure label="Meetings in 30 days" value={String(m.meetings)} />
          <RoiFigure label="Pipeline influenced" value={money(m.pipeline, { compact: true })} />
          <div className="col-span-2 flex items-center justify-between gap-3 border-t border-white/15 pt-4 sm:col-span-1 sm:block sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
            <p className="tabular text-3xl font-extrabold leading-none text-brand md:text-4xl">{m.budgetUsed ? `${Math.round(m.pipeline / m.budgetUsed)}x` : "n/a"}</p>
            <p className="flex items-center gap-1 text-xs font-medium text-white/70 sm:mt-1.5">
              pipeline per dollar <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </p>
          </div>
        </Link>
      ) : null}

      {warning ? (
        <Notice tone="warning" icon={<TriangleAlert aria-hidden />}>
          <strong>Quarter-end window.</strong> {warning}{" "}
          <Link href="/plan" className="font-semibold underline underline-offset-2">
            Change the date
          </Link>
        </Notice>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Card className="flex flex-col overflow-hidden">
          <div className="bg-brand px-5 py-5 text-ink">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink/75">Off the record · Invitation only</p>
            <p className="mt-2 text-lg font-semibold leading-snug md:text-xl">{d.sharpened?.approval.state === "approved" ? d.sharpened.title : d.topic || "No topic yet"}</p>
            {d.sharpened?.approval.state === "approved" && d.topic ? <p className="mt-1 text-sm text-ink/75">Topic: {d.topic}</p> : null}
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 p-5 text-sm sm:grid-cols-3">
            <Info icon={<CalendarDays aria-hidden />} label="Date">
              {formatDate(d.date, "short")}
              <br />
              <span className="text-ink-muted">{formatTime(d.time)}</span>
            </Info>
            <Info icon={<MapPin aria-hidden />} label="City and venue">
              {d.city || "Not set"}
              <br />
              <span className="text-ink-muted">{venue ? venue.name : "Venue not chosen"}</span>
            </Info>
            <Info icon={<Users aria-hidden />} label="Seats">
              {guests} guests + {ws.lemonEdgeTeam.length} LemonEdge
              <br />
              <span className="text-ink-muted">{d.seats} seats, {d.audience.toLowerCase()} audience</span>
            </Info>
            <Info icon={<Wallet aria-hidden />} label="Budget">
              {money(d.budget)}
              <br />
              <span className="text-ink-muted">{money(m.budgetUsed)} committed</span>
            </Info>
            <Info icon={<UserRound aria-hidden />} label="Host" className="col-span-2">
              {d.hostName || "Not set"}
              <br />
              <span className="text-ink-muted">{[d.hostRole, d.hostFirm].filter(Boolean).join(", ") || "Host role not set"}</span>
            </Info>
          </dl>
          <ul className="mt-auto flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line bg-surface/60 px-5 py-3 text-xs font-medium text-ink-soft">
            <li>Hosted by a customer CFO, not sales</li>
            <li>Chatham House Rule</li>
            <li>2-minute welcome, no slides, no pitch</li>
            <li>Invite about {Math.round(guests * 1.75)} to seat {guests}</li>
          </ul>
        </Card>

        <Card className="flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Progress</h2>
              <span className="tabular text-sm text-ink-muted">{approvedSteps} of 6 approved</span>
            </div>
            <Progress value={approvedSteps} max={6} label="Steps approved" className="mt-3" />
            <ol className="mt-4 space-y-1">
              {STEPS.map((s, i) => {
                const st = stepStatus(ws, s.id);
                return (
                  <li key={s.id}>
                    <Link href={s.href} className="group flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-surface">
                      <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-surface text-xs font-bold group-hover:bg-white">{i + 1}</span>
                      <span className="flex-1 text-sm font-medium">{s.label}</span>
                      <StepBadge status={st} />
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
          <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row">
            {pending.length ? (
              <Button asChild variant="dark" size="sm" className="sm:flex-1">
                <Link href="/approvals">
                  <Inbox aria-hidden /> Review {pending.length} draft{pending.length === 1 ? "" : "s"}
                </Link>
              </Button>
            ) : null}
            {nextStep ? (
              <Button asChild variant="outline" size="sm" className="sm:flex-1">
                <Link href={nextStep.href}>
                  Continue: {nextStep.label} <ArrowRight aria-hidden />
                </Link>
              </Button>
            ) : null}
          </div>
        </Card>
      </div>

      <section aria-labelledby="key-numbers">
        <div className="mb-3 flex items-end justify-between">
          <h2 id="key-numbers" className="text-lg font-semibold">
            Key numbers
          </h2>
          <Link href="/results" className="text-sm font-semibold text-info-ink underline-offset-2 hover:underline">
            Full results
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Stat label="Invites sent" value={m.invited} hint={`${ws.guests.length} on the list`} />
          <Stat label="Accepted" value={m.accepted} hint={`${pct(m.acceptanceRate)} acceptance`} />
          <Stat label="Seats filled" value={`${m.seatsFilled}/${m.seats}`} hint="incl. host and LemonEdge" />
          <Stat label="Budget used" value={money(m.budgetUsed, { compact: true })} hint={`of ${money(m.budget, { compact: true })}`} />
          <Stat label="Meetings booked" value={m.meetings} hint="within 30 days" />
          <Stat label="Pipeline influenced" value={money(m.pipeline, { compact: true })} hint={m.meetings ? `${money(m.costPerMeeting)} per meeting` : "no meetings yet"} />
        </div>
        {d.id === "dinner-vol-1" ? <p className="mt-3 text-xs text-ink-muted">The sample dinner is shown across its full lifecycle, including post-dinner notes and results, so every step has something to look at.</p> : null}
      </section>
    </div>
  );
}

function RoiFigure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-white/60">{label}</p>
      <p className="tabular mt-1 text-2xl font-bold leading-none">{value}</p>
    </div>
  );
}

function Info({ icon, label, children, className }: { icon: React.ReactNode; label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted [&_svg]:size-3.5">
        {icon}
        {label}
      </dt>
      <dd className="mt-1 font-medium leading-snug">{children}</dd>
    </div>
  );
}
