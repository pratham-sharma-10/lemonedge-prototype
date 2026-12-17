"use client";
import * as React from "react";
import { Download, FileWarning, Send, Sparkles, Upload, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { PageHeader } from "@/components/page-header";
import { Notice, SectionTitle, Spinner } from "@/components/misc";
import { useToast } from "@/components/toast";
import { GuestList } from "@/components/guests/guest-list";
import { SearchStringsPanel } from "@/components/guests/search-strings";
import { GuestSources } from "@/components/guests/sources";
import { InviteDrafts } from "@/components/guests/invite-drafts";
import { useWs } from "@/lib/use-ws";
import { updateWorkspace } from "@/lib/store";
import { callAI } from "@/lib/actions";
import { fallbackScoreGuests } from "@/lib/fallbacks";
import { toDinnerLite, toGuestLite } from "@/lib/lite";
import { mixTargets, recommendMix, rulesScore } from "@/lib/scoring";
import { csvTemplate, guestsFromCsv } from "@/lib/csv";
import { sampleGuestRecords } from "@/lib/seed";
import { downloadFile, uid } from "@/lib/utils";
import type { ScoreGuestsInput, ScoreGuestsOutput } from "@/lib/ai-contracts";
import type { Guest, Workspace } from "@/lib/types";

function applyRulesAndMix(w: Workspace) {
  for (const g of w.guests) if (!g.score) g.score = rulesScore(g, w.dinner);
  const mix = recommendMix(w.guests, w.dinner.seats, w.lemonEdgeTeam.length);
  for (const g of w.guests) {
    g.mixRole = mix[g.id]?.mixRole;
    g.recommended = mix[g.id]?.recommended ?? false;
  }
}

export default function GuestsPage() {
  const ws = useWs();
  const toast = useToast();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [scoring, setScoring] = React.useState(false);
  const [csvErrors, setCsvErrors] = React.useState<string[]>([]);
  const [csvWarnings, setCsvWarnings] = React.useState<string[]>([]);
  const [pendingImport, setPendingImport] = React.useState<Guest[] | null>(null);
  const t = mixTargets(ws.dinner.seats, ws.lemonEdgeTeam.length);
  const rec = ws.guests.filter((g) => g.recommended);
  const recCount = (r: string) => rec.filter((g) => g.mixRole === r).length;
  const recShortlisted = rec.filter((g) => g.status === "Shortlisted");

  const importGuests = (guests: Guest[], mode: "replace" | "add") => {
    updateWorkspace((w) => {
      if (mode === "replace") {
        const ids = new Set(w.guests.map((g) => g.id));
        w.guests = guests;
        w.seats = w.seats.map((s) => (s.occupant && ids.has(s.occupant) ? { ...s, occupant: null } : s));
        w.followUps = [];
      } else {
        const key = (g: Guest) => `${g.name}|${g.firm}`.toLowerCase();
        const existing = new Set(w.guests.map(key));
        w.guests.push(...guests.filter((g) => !existing.has(key(g))));
      }
      applyRulesAndMix(w);
    });
    toast(`${guests.length} guest${guests.length === 1 ? "" : "s"} loaded and scored with the rules. Use Score guests for an AI pass.`);
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCsvErrors([]);
    setCsvWarnings([]);
    if (!/\.csv$/i.test(file.name) && file.type !== "text/csv") {
      setCsvErrors([`"${file.name}" is not a CSV file. Export your sheet as CSV (comma-separated) and try again.`]);
      return;
    }
    if (file.size > 2_000_000) {
      setCsvErrors(["That file is larger than 2 MB. Please trim it to your shortlist first."]);
      return;
    }
    const text = await file.text();
    const res = guestsFromCsv(text, () => uid("g"));
    setCsvWarnings(res.warnings.slice(0, 6));
    if (!res.ok) {
      setCsvErrors(res.errors);
      return;
    }
    if (ws.guests.length) setPendingImport(res.guests);
    else importGuests(res.guests, "replace");
  };

  const score = async () => {
    if (!ws.guests.length) return;
    setScoring(true);
    const res = await callAI<ScoreGuestsInput, ScoreGuestsOutput>("score-guests", { dinner: toDinnerLite(ws.dinner), guests: ws.guests.map(toGuestLite) }, fallbackScoreGuests);
    updateWorkspace((w) => {
      for (const s of res.data.scores) {
        const g = w.guests.find((x) => x.id === s.guestId);
        if (!g) continue;
        const total = Math.min(100, s.breakdown.reduce((a, f) => a + f.points, 0));
        g.score = { total, breakdown: s.breakdown, why: s.why, source: res.source };
      }
      applyRulesAndMix(w);
    });
    setScoring(false);
    toast(res.notice ?? `Scored ${res.data.scores.length} guests and marked the recommended mix`, res.notice ? "warning" : "success");
  };

  const inviteRecommended = () => {
    updateWorkspace((w) => {
      for (const g of w.guests) if (g.recommended && g.status === "Shortlisted") g.status = "Invited";
    });
    toast(`${recShortlisted.length} guests moved to Invited. Draft their emails below.`);
  };

  return (
    <div>
      <PageHeader step="guests" ws={ws} title="Find the right twelve" description={`Private equity finance leaders only. Rank the list, mark the recommended mix, and draft personal invites in the host's voice. Invite about ${t.inviteTarget} to seat ${t.guests}.`} />

      <div className="mb-4 flex flex-wrap gap-2">
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" id="csv-upload" onChange={onFile} />
        <Button variant="dark" onClick={() => fileRef.current?.click()}>
          <Upload aria-hidden /> Upload CSV
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            const guests = sampleGuestRecords();
            if (ws.guests.length) setPendingImport(guests);
            else importGuests(guests, "replace");
          }}
        >
          <Users aria-hidden /> Use sample list
        </Button>
        <Button variant="ghost" onClick={() => {
            if (downloadFile("close-table-guest-template.csv", csvTemplate(), "text/csv;charset=utf-8") === "copied") toast("CSV template copied. Downloads are off in this preview.");
          }}>
          <Download aria-hidden /> CSV template
        </Button>
        <div className="flex w-full gap-2 sm:ml-auto sm:w-auto">
          <Button onClick={score} disabled={scoring || !ws.guests.length} className="flex-1 sm:flex-none">
            {scoring ? <Spinner /> : <Sparkles aria-hidden />} {scoring ? "Scoring..." : "Score guests"}
          </Button>
        </div>
      </div>

      {csvErrors.length ? (
        <Notice tone="warning" icon={<FileWarning aria-hidden />} className="mb-4">
          <p className="font-semibold">That file could not be imported.</p>
          <ul className="mt-1 list-disc pl-4">
            {csvErrors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
          <p className="mt-1">Columns: name, title, firm, firm_type, aum_band, relationship, city, signals (separated by semicolons), notes.</p>
        </Notice>
      ) : null}
      {csvWarnings.length && !csvErrors.length ? (
        <Notice tone="neutral" className="mb-4">
          <p className="font-semibold">Imported with a few notes:</p>
          <ul className="mt-1 list-disc pl-4">
            {csvWarnings.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Notice>
      ) : null}

      <GuestSources />

      {ws.guests.length ? (
        <Card className="mb-6 grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <p className="text-sm font-semibold">
              Recommended mix: invite {rec.length} to seat {t.guestSeats} guests
              <span className="font-normal text-ink-muted"> (plus the host and {ws.lemonEdgeTeam.length} from LemonEdge)</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
              <span>
                <strong className="tabular text-ink">{recCount("Client")}</strong> customer advocates
              </span>
              <span>
                <strong className="tabular text-ink">{recCount("Magnet")}</strong> magnets
              </span>
              <span>
                <strong className="tabular text-ink">{recCount("Prospect")}</strong> target prospects
              </span>
            </div>
            <p className="mt-1.5 text-xs text-ink-muted">
              In the room: {t.seatClients}, {t.seatMagnets}, {t.seatProspects}. About 1.75 invites per seat covers late declines. Click any score for the breakdown.
            </p>
          </div>
          {recShortlisted.length ? (
            <Button variant="dark" onClick={inviteRecommended}>
              <Send aria-hidden /> Invite recommended ({recShortlisted.length})
            </Button>
          ) : null}
        </Card>
      ) : null}

      <section className="mb-10">
        <SectionTitle description="Ranked by fit. Change status as replies come in.">Invite list</SectionTitle>
        <GuestList guests={ws.guests} />
      </section>

      <div className="grid gap-8 xl:grid-cols-[1.4fr_1fr]">
        <InviteDrafts ws={ws} />
        <div>
          <SearchStringsPanel dinner={ws.dinner} />
        </div>
      </div>

      <Dialog open={!!pendingImport} onOpenChange={(o) => !o && setPendingImport(null)}>
        <DialogContent title={`${pendingImport?.length ?? 0} guests ready to import`} description="Replace the current list, or add new people to it? Adding skips anyone already on the list.">
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button
              variant="outline"
              onClick={() => {
                if (pendingImport) importGuests(pendingImport, "add");
                setPendingImport(null);
              }}
            >
              Add to list
            </Button>
            <Button
              variant="dark"
              onClick={() => {
                if (pendingImport) importGuests(pendingImport, "replace");
                setPendingImport(null);
              }}
            >
              Replace list
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
