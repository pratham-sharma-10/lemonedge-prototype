"use client";
import * as React from "react";
import { ArrowLeftRight, CircleCheck, Eraser, Printer, Star, TriangleAlert, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { EmptyState, Notice } from "@/components/misc";
import { useToast } from "@/components/toast";
import { useWs } from "@/lib/use-ws";
import { updateWorkspace } from "@/lib/store";
import { HOST, autoSeat, normalizeSeats, seatPerson, seatReason, seatedGuestPool, type SeatPerson } from "@/lib/seating";
import { cn, firstName, formatDate, formatTime, initials, isPreview } from "@/lib/utils";
import type { Seat, Workspace } from "@/lib/types";

function seatStyle(p: SeatPerson | null) {
  if (!p) return "border-dashed border-line bg-white text-ink-muted";
  if (p.kind === "host") return "border-ink bg-ink text-white";
  if (p.kind === "lemonedge") return "border-brand bg-brand text-ink";
  if (p.role === "Client") return "border-success/40 bg-success-soft text-success";
  if (p.role === "Magnet") return "border-ink bg-brand-soft text-ink";
  return "border-line bg-white text-ink";
}

export default function SeatingPage() {
  const ws = useWs();
  const toast = useToast();
  const seats = normalizeSeats(ws);
  const [selected, setSelected] = React.useState<number | null>(null);
  const [moving, setMoving] = React.useState<number | null>(null);
  const [dragFrom, setDragFrom] = React.useState<number | null>(null);

  const seatedIds = new Set(seats.map((s) => s.occupant).filter(Boolean) as string[]);
  const pool = seatedGuestPool(ws);
  const unseated = pool.filter((g) => !seatedIds.has(g.id));
  const reasons = seats.map((s) => seatReason(ws, seats, s.position));
  const issues = reasons.filter((r, i) => seats[i].occupant && r.warning).length;
  const guestSeats = seats.filter((s) => s.occupant && s.occupant !== HOST && !s.occupant.startsWith("le-")).length;

  const swap = (a: number, b: number) => {
    if (a === b) return;
    if (a === 0 || b === 0) {
      toast("The host stays at the head of the table.", "warning");
      return;
    }
    updateWorkspace((w) => {
      const s = normalizeSeats(w);
      const tmp = s[a].occupant;
      s[a].occupant = s[b].occupant;
      s[b].occupant = tmp;
      w.seats = s;
    });
    setSelected(b);
    setMoving(null);
    toast("Seats swapped. Reasons updated.");
  };

  const onSeatClick = (i: number) => {
    if (moving !== null) {
      swap(moving, i);
      return;
    }
    setSelected(i === selected ? null : i);
  };

  const place = (guestId: string) => {
    const target = selected !== null && selected !== 0 ? selected : seats.findIndex((s) => !s.occupant);
    if (target < 0) {
      toast("No empty seat. Select a seat first to replace who is there.", "warning");
      return;
    }
    updateWorkspace((w) => {
      const s = normalizeSeats(w);
      s[target].occupant = guestId;
      w.seats = s;
    });
    setSelected(target);
  };

  const sel = selected !== null ? seats[selected] : null;
  const selPerson = sel ? seatPerson(sel.occupant, ws) : null;

  return (
    <div>
      <div className="no-print">
        <PageHeader step="seating" ws={ws} title="Seat the room" description="Host at the head, magnets beside the host, every prospect next to a happy customer, LemonEdge spread out, and never two people from the same firm side by side." />

        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Button
            onClick={() => {
              updateWorkspace((w) => {
                w.seats = autoSeat(w);
              });
              setSelected(null);
              setMoving(null);
              toast("Auto-seated with the four seating rules");
            }}
            disabled={!pool.length}
          >
            <Wand2 aria-hidden /> Auto-seat
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              updateWorkspace((w) => {
                w.seats = normalizeSeats(w).map((s) => ({ ...s, occupant: s.position === 0 ? HOST : s.occupant?.startsWith("le-") ? s.occupant : null }));
              });
              setSelected(null);
            }}
          >
            <Eraser aria-hidden /> Clear guests
          </Button>
          <Button variant="ghost" onClick={() => (isPreview() ? toast("Printing is off in this preview. Run the app locally to print name cards.", "info") : window.print())} disabled={!guestSeats}>
            <Printer aria-hidden /> Print name cards
          </Button>
          <div className="w-full sm:ml-auto sm:w-auto">
            {guestSeats ? (
              issues ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-3 py-1.5 text-xs font-semibold text-warning">
                  <TriangleAlert className="size-3.5" aria-hidden /> {issues} seat{issues > 1 ? "s" : ""} break a rule
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1.5 text-xs font-semibold text-success">
                  <CircleCheck className="size-3.5" aria-hidden /> Every seating rule is met
                </span>
              )
            ) : null}
          </div>
        </div>

        {!pool.length ? (
          <EmptyState icon={<Wand2 />} title="No accepted guests yet">
            Seating uses guests whose status is Accepted or Attended. Update statuses on the Guests step, then click Auto-seat.
          </EmptyState>
        ) : null}

        {moving !== null ? (
          <Notice tone="brand" icon={<ArrowLeftRight aria-hidden />} className="mb-4">
            Moving {seatPerson(seats[moving].occupant, ws)?.name ?? "this seat"}. Choose the seat to swap with.{" "}
            <button type="button" className="font-semibold underline" onClick={() => setMoving(null)}>
              Cancel
            </button>
          </Notice>
        ) : null}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Card className="p-3 sm:p-6">
            <RoundTable seats={seats} ws={ws} selected={selected} moving={moving} reasons={reasons} onSeatClick={onSeatClick} dragFrom={dragFrom} setDragFrom={setDragFrom} onDrop={swap} />
            <Legend />
          </Card>

          <div className="space-y-4">
            <Card className="p-4" aria-live="polite">
              {sel && selPerson ? (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Seat {sel.position + 1}{sel.position === 0 ? " · Head of table" : ""}</p>
                  <p className="mt-1 text-lg font-semibold leading-snug">{selPerson.name}</p>
                  <p className="text-sm text-ink-muted">
                    {selPerson.title}
                    {selPerson.firm ? `, ${selPerson.firm}` : ""}
                  </p>
                  <div className="mt-3 rounded-lg bg-surface p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Why here</p>
                    <p className="mt-1 text-sm leading-relaxed">{reasons[sel.position].text}</p>
                    {reasons[sel.position].warning ? (
                      <p className="mt-2 flex items-start gap-1.5 text-sm font-medium text-warning">
                        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {reasons[sel.position].warning}
                      </p>
                    ) : null}
                  </div>
                  {sel.position !== 0 ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" variant="dark" onClick={() => setMoving(sel.position)}>
                        <ArrowLeftRight aria-hidden /> Swap with another seat
                      </Button>
                      {selPerson.kind === "guest" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            updateWorkspace((w) => {
                              const s = normalizeSeats(w);
                              s[sel.position].occupant = null;
                              w.seats = s;
                            })
                          }
                        >
                          Unseat
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : sel ? (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Seat {sel.position + 1}</p>
                  <p className="mt-1 text-sm text-ink-soft">Empty seat. Place an accepted guest from the list below, or swap someone in.</p>
                </div>
              ) : (
                <p className="text-sm text-ink-soft">
                  <strong className="text-ink">Click a seat</strong> to see why that person sits there. Drag one seat onto another to swap on desktop, or use Swap on a phone. Reasons update as you move people.
                </p>
              )}
            </Card>

            {unseated.length ? (
              <Card className="p-4">
                <p className="text-sm font-semibold">Accepted, not seated ({unseated.length})</p>
                <p className="text-xs text-ink-muted">{selected !== null && selected !== 0 ? `Click a name to put them in seat ${selected + 1}.` : "Click a name to place them in the next empty seat."}</p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {unseated.map((g) => (
                    <li key={g.id}>
                      <button type="button" onClick={() => place(g.id)} className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold hover:bg-surface">
                        {g.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}

            <Card className="p-4">
              <p className="text-sm font-semibold">Seat by seat</p>
              <ol className="mt-2 divide-y divide-line">
                {seats.map((s, i) => {
                  const p = seatPerson(s.occupant, ws);
                  return (
                    <li key={i}>
                      <button type="button" onClick={() => setSelected(i)} className={cn("flex w-full items-start gap-3 py-2 text-left", selected === i && "bg-brand-soft/40")}>
                        <span className="tabular mt-0.5 w-5 shrink-0 text-xs font-bold text-ink-muted">{i + 1}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold">{p ? p.name : "Empty"}</span>
                          <span className="block text-xs leading-snug text-ink-muted">{reasons[i].text}</span>
                          {reasons[i].warning ? <span className="mt-0.5 block text-xs font-medium text-warning">{reasons[i].warning}</span> : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </Card>
          </div>
        </div>
      </div>

      <PrintCards ws={ws} seats={seats} />
    </div>
  );
}

function RoundTable({
  seats,
  ws,
  selected,
  moving,
  reasons,
  onSeatClick,
  dragFrom,
  setDragFrom,
  onDrop,
}: {
  seats: Seat[];
  ws: Workspace;
  selected: number | null;
  moving: number | null;
  reasons: { text: string; warning?: string }[];
  onSeatClick: (i: number) => void;
  dragFrom: number | null;
  setDragFrom: (i: number | null) => void;
  onDrop: (a: number, b: number) => void;
}) {
  const n = seats.length;
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[560px]" role="group" aria-label={`Round table with ${n} seats`}>
      <div className="absolute inset-[22%] grid place-items-center rounded-full border border-line bg-surface">
        <div className="px-4 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-muted sm:text-xs">The Close Table</p>
          <p className="mt-1 text-xs font-semibold text-ink sm:text-sm">{formatDate(ws.dinner.date, "short")}</p>
          <p className="text-[11px] text-ink-muted sm:text-xs">
            {formatTime(ws.dinner.time)} · {n} seats
          </p>
        </div>
      </div>
      {seats.map((s, i) => {
        const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
        const r = 40;
        const left = 50 + r * Math.cos(angle);
        const top = 50 + r * Math.sin(angle);
        const p = seatPerson(s.occupant, ws);
        const warn = !!(s.occupant && reasons[i].warning);
        return (
          <button
            key={i}
            type="button"
            draggable={i !== 0 && !!p}
            onDragStart={(e) => {
              setDragFrom(i);
              e.dataTransfer.effectAllowed = "move";
            }}
            onDragOver={(e) => {
              if (dragFrom !== null) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragFrom !== null) onDrop(dragFrom, i);
              setDragFrom(null);
            }}
            onDragEnd={() => setDragFrom(null)}
            onClick={() => onSeatClick(i)}
            aria-pressed={selected === i}
            aria-label={`Seat ${i + 1}: ${p ? `${p.name}, ${p.title}${p.firm ? `, ${p.firm}` : ""}` : "empty"}${warn ? ". Needs attention" : ""}`}
            className="group absolute flex w-[74px] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 sm:w-[96px]"
            style={{ left: `${left}%`, top: `${top}%` }}
          >
            <span
              className={cn(
                "relative grid size-11 place-items-center rounded-full border-2 text-sm font-bold transition-transform group-hover:scale-105 sm:size-14 sm:text-base",
                seatStyle(p),
                selected === i && "ring-4 ring-brand/70",
                moving === i && "ring-4 ring-info",
                dragFrom === i && "opacity-50",
              )}
            >
              {p ? initials(p.name) : i + 1}
              {p?.role === "Magnet" ? <Star className="absolute -right-1 -top-1 size-4 fill-brand text-ink" aria-hidden /> : null}
              {warn ? <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-[#d9a335] ring-2 ring-white" aria-hidden /> : null}
            </span>
            <span className="w-full truncate text-center text-[11px] font-semibold leading-tight text-ink sm:text-xs">{p ? (p.kind === "host" ? `${firstName(p.name)} (host)` : firstName(p.name)) : "Empty"}</span>
            <span className="hidden w-full truncate text-center text-[10px] leading-tight text-ink-muted sm:block">{p ? p.firm : ""}</span>
          </button>
        );
      })}
    </div>
  );
}

function Legend() {
  const items = [
    { label: "Host", cls: "border-ink bg-ink" },
    { label: "LemonEdge", cls: "border-brand bg-brand" },
    { label: "Happy customer", cls: "border-success/40 bg-success-soft" },
    { label: "Magnet", cls: "border-ink bg-brand-soft" },
    { label: "Prospect", cls: "border-line bg-white" },
  ];
  return (
    <ul className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-ink-soft">
      {items.map((x) => (
        <li key={x.label} className="flex items-center gap-1.5">
          <span className={cn("size-3 rounded-full border-2", x.cls)} aria-hidden /> {x.label}
        </li>
      ))}
    </ul>
  );
}

function PrintCards({ ws, seats }: { ws: Workspace; seats: Seat[] }) {
  return (
    <div className="print-only">
      <h1 style={{ fontSize: 20, fontWeight: 700 }}>{ws.dinner.name}: seating and name cards</h1>
      <p style={{ fontSize: 12, marginBottom: 12 }}>
        {formatDate(ws.dinner.date)}, {formatTime(ws.dinner.time)}, {ws.dinner.city}. Off the record.
      </p>
      <ol style={{ fontSize: 12, marginBottom: 16, columns: 2 }}>
        {seats.map((s, i) => {
          const p = seatPerson(s.occupant, ws);
          return (
            <li key={i}>
              Seat {i + 1}: {p ? `${p.name}, ${p.title}${p.firm ? `, ${p.firm}` : ""}` : "Empty"}
            </li>
          );
        })}
      </ol>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {seats.map((s, i) => {
          const p = seatPerson(s.occupant, ws);
          if (!p) return null;
          return (
            <div key={i} style={{ border: "1px solid #999", borderRadius: 6, padding: "22px 12px", textAlign: "center", breakInside: "avoid" }}>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{p.name}</div>
              <div style={{ fontSize: 11, marginTop: 4 }}>
                {p.title}
                {p.firm ? `, ${p.firm}` : ""}
              </div>
            </div>
          );
        })}
      </div>
      <p style={{ fontSize: 9, marginTop: 16 }}>A personal concept by Pratham Sharma. Not an official LemonEdge product. All guests, firms and venues are sample data.</p>
    </div>
  );
}
