"use client";
import { Camera, ShieldAlert, Sparkles, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox, Input } from "@/components/ui/input";
import { updateWorkspace } from "@/lib/store";
import { addDays, cn, formatDate } from "@/lib/utils";
import { MEMORABLE_MOMENTS, PHOTO_RULES, PHOTO_SHOT_LIST, RISKS, defaultTeam } from "@/lib/v2";
import type { Workspace } from "@/lib/types";

export function TeamCard({ ws }: { ws: Workspace }) {
  const team = ws.team ?? defaultTeam();
  const edit = (i: number, fn: (t: (typeof team)[number]) => void) =>
    updateWorkspace((w) => {
      if (!w.team) w.team = defaultTeam();
      fn(w.team[i]);
    });
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="size-4" aria-hidden /> Who I work with internally
        </CardTitle>
        <CardDescription>One owner in Marketing. Each team has one job and a date, counted back from the dinner.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                <th className="py-2 pr-3">Done</th>
                <th className="py-2 pr-3">Team</th>
                <th className="py-2 pr-3">Owner</th>
                <th className="py-2 pr-3">What they do</th>
                <th className="py-2">By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {team.map((t, i) => (
                <tr key={t.id} className="align-top">
                  <td className="py-2 pr-3">
                    <Checkbox aria-label={`${t.team} done`} checked={t.done} onChange={(e) => edit(i, (x) => (x.done = e.target.checked))} />
                  </td>
                  <td className="py-2 pr-3 font-semibold">{t.team}</td>
                  <td className="py-2 pr-3">
                    <label htmlFor={`team-owner-${t.id}`} className="sr-only">
                      Owner for {t.team}
                    </label>
                    <Input id={`team-owner-${t.id}`} value={t.owner} onChange={(e) => edit(i, (x) => (x.owner = e.target.value))} className="h-8 min-w-40 text-sm" />
                  </td>
                  <td className={cn("py-2 pr-3 text-ink-soft", t.done && "text-ink-muted")}>{t.does}</td>
                  <td className="tabular whitespace-nowrap py-2 text-ink-soft">
                    {formatDate(addDays(ws.dinner.date, -t.daysBefore), "short")}
                    <span className="block text-[11px] text-ink-muted">{t.daysBefore} days before</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export function MomentsCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="size-4" aria-hidden /> Five memorable moments
        </CardTitle>
        <CardDescription>Cheap to do, hard to forget. None of them is a pitch.</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="space-y-3">
          {MEMORABLE_MOMENTS.map((m, i) => (
            <li key={m.title} className="flex gap-3">
              <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold">{i + 1}</span>
              <div>
                <p className="text-sm font-semibold leading-snug">{m.title}</p>
                <p className="text-sm leading-snug text-ink-soft">{m.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

export function PhotoCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Camera className="size-4" aria-hidden /> Photo consent and shot list
        </CardTitle>
        <CardDescription>Off the record means guests choose. Content still works without faces.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">Consent</p>
          <ul className="list-disc space-y-1 pl-4 text-ink-soft">
            {PHOTO_RULES.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">Shot list</p>
          <ol className="list-decimal space-y-1 pl-4 text-ink-soft">
            {PHOTO_SHOT_LIST.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
        </div>
      </CardContent>
    </Card>
  );
}

export function RisksCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldAlert className="size-4" aria-hidden /> Risks and plan B
        </CardTitle>
        <CardDescription>What could go wrong, and what we do about it.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3 text-sm">
          {RISKS.map((r) => (
            <li key={r.risk}>
              <p className="font-semibold leading-snug">{r.risk}</p>
              <p className="leading-snug text-ink-soft">{r.plan}</p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
