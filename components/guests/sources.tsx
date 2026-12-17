"use client";
import { Compass, HeartHandshake } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CUSTOMER_ROSTER, advocateCandidates } from "@/lib/v2";
import { cn } from "@/lib/utils";

const SOURCES = [
  {
    who: "Customer advocates (2 or 3, host included)",
    where: "The 27-customer roster in the CRM, checked with Customer Success. Private equity, near New York, healthy account, not asked last quarter.",
  },
  {
    who: "Prospects (about 7)",
    where: "Sales' target accounts and open opportunities, plus a Sales Navigator search: private equity, CFO / COO / Head of Fund Finance / Finance Director, New York. Rank first those with a reason to care now: new fund, new in seat, hiring fund accountants, posting about the close.",
  },
  {
    who: "Magnets (2, not customers)",
    where: "People peers want to meet: CFOs who speak at private equity finance events or sit on association boards. Reached through a warm intro from a LemonEdge executive, investor or customer, and offered a co-host seat.",
  },
  {
    who: "A warm path for every name",
    where: "Before anyone is invited, note who knows them: a rep, an executive, a customer or a partner. The invite comes from the host and executive sponsor, never a marketing email.",
  },
];

export function GuestSources() {
  const na = CUSTOMER_ROSTER.filter((c) => c.region === "North America").length;
  const candidates = advocateCandidates();
  return (
    <div className="mb-8 grid gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Compass className="size-4" aria-hidden /> Where the guests come from
          </CardTitle>
          <CardDescription>Then upload the list as a CSV (CRM export) and this page ranks it. No scraping.</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="space-y-3 text-sm">
            {SOURCES.map((s, i) => (
              <li key={s.who} className="flex gap-3">
                <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold">{i + 1}</span>
                <div>
                  <p className="font-semibold leading-snug">{s.who}</p>
                  <p className="leading-snug text-ink-soft">{s.where}</p>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HeartHandshake className="size-4" aria-hidden /> Customer roster: pick the advocates
          </CardTitle>
          <CardDescription>
            {CUSTOMER_ROSTER.length} customers, {na} in North America ({Math.round((na / CUSTOMER_ROSTER.length) * 100)}%). Suggested advocates are private equity, near New York, healthy and not used recently. Sample data.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Suggested for this dinner</p>
          <ul className="mb-4 flex flex-wrap gap-2">
            {candidates.slice(0, 4).map((c) => (
              <li key={c.firm}>
                <Badge variant="brand">
                  {c.firm}
                  {c.contact ? ` · ${c.contact}` : ""}
                </Badge>
              </li>
            ))}
          </ul>
          <div className="max-h-64 overflow-y-auto rounded-[10px] border border-line">
            <table className="w-full text-[13px]">
              <thead className="sticky top-0 bg-surface">
                <tr className="text-left text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="px-3 py-1.5">Firm</th>
                  <th className="px-3 py-1.5">Segment</th>
                  <th className="px-3 py-1.5">City</th>
                  <th className="px-3 py-1.5">Health</th>
                  <th className="px-3 py-1.5">Last advocate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {CUSTOMER_ROSTER.map((c) => (
                  <tr key={c.firm} className={cn(c.region !== "North America" && "text-ink-muted")}>
                    <td className="px-3 py-1.5 font-medium">{c.firm}</td>
                    <td className="px-3 py-1.5">{c.segment}</td>
                    <td className="px-3 py-1.5">{c.city}</td>
                    <td className="px-3 py-1.5">
                      <span className={cn(c.health === "At risk" && "text-danger", c.health === "Watch" && "text-warning")}>{c.health}</span>
                    </td>
                    <td className="px-3 py-1.5">{c.lastAdvocate ?? "Not yet"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
