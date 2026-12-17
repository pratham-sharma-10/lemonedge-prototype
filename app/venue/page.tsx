"use client";
import * as React from "react";
import { Check, MapPin, Plus, ShieldCheck, Sparkles, Trash2, Users, Volume2, Wine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/page-header";
import { ApprovalPill, ApproveButton } from "@/components/approval";
import { SourceBadge } from "@/components/ai-status";
import { EmptyState, Notice, SectionTitle, Spinner } from "@/components/misc";
import { useToast } from "@/components/toast";
import { useWs } from "@/lib/use-ws";
import { updateWorkspace } from "@/lib/store";
import { callAI } from "@/lib/actions";
import { fallbackRankVenues } from "@/lib/fallbacks";
import { toDinnerLite } from "@/lib/lite";
import { cn, draftApproval, money, uid } from "@/lib/utils";
import { allInCost, costsOf, type DinnerCosts } from "@/lib/v2";
import type { RankVenuesInput, RankVenuesOutput } from "@/lib/ai-contracts";
import type { NoiseLevel, PriceBand, Venue, VenueType, WineProgram } from "@/lib/types";

const TYPES: VenueType[] = ["Restaurant private room", "Members' club", "Hotel private dining"];
const NOISE: NoiseLevel[] = ["Quiet", "Moderate", "Lively"];
const PRICE: PriceBand[] = ["$$", "$$$", "$$$$"];
const WINE: WineProgram[] = ["Strong", "Good", "Basic"];

interface Filters {
  type: string;
  neighborhood: string;
  capacity: string;
  noise: string;
  price: string;
  wine: string;
  maxSpend: string;
}
const NO_FILTERS: Filters = { type: "", neighborhood: "", capacity: "", noise: "", price: "", wine: "", maxSpend: "" };

export default function VenuePage() {
  const ws = useWs();
  const toast = useToast();
  const [filters, setFilters] = React.useState<Filters>(NO_FILTERS);
  const [loading, setLoading] = React.useState(false);
  const [adding, setAdding] = React.useState(false);
  const d = ws.dinner;

  const hoods = [...new Set(ws.venues.map((v) => v.neighborhood).filter(Boolean))].sort();
  const filtered = ws.venues.filter(
    (v) =>
      (!filters.type || v.type === filters.type) &&
      (!filters.neighborhood || v.neighborhood === filters.neighborhood) &&
      (!filters.capacity || v.capacity >= Number(filters.capacity)) &&
      (!filters.noise || v.noise === filters.noise) &&
      (!filters.price || v.priceBand === filters.price) &&
      (!filters.wine || v.wine === filters.wine) &&
      (!filters.maxSpend || v.minSpend <= Number(filters.maxSpend)),
  );
  const activeFilters = Object.values(filters).filter(Boolean).length;

  const rank = async () => {
    if (!ws.venues.length) return;
    setLoading(true);
    const res = await callAI<RankVenuesInput, RankVenuesOutput>("rank-venues", { dinner: toDinnerLite(d), venues: ws.venues }, fallbackRankVenues);
    updateWorkspace((w) => {
      w.venueRanking = { items: res.data.ranked, source: res.source, approval: draftApproval() };
    });
    setLoading(false);
    toast(res.notice ?? "Ranked. Review the top 3.", res.notice ? "warning" : "success");
  };

  const select = (v: Venue) => {
    updateWorkspace((w) => {
      w.dinner.venueId = v.id;
    });
    const all = allInCost(v.minSpend, costsOf(ws.dinner));
    toast(`${v.name} selected: ${money(all)} all in at minimum spend.`, all > ws.dinner.budget ? "warning" : "success");
  };

  const setF = (k: keyof Filters) => (e: React.ChangeEvent<HTMLSelectElement>) => setFilters((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div>
      <PageHeader step="venue" ws={ws} title="Choose the venue" description={`Ranked on all-in cost, not the headline minimum: minimum spend plus tax, tip, photographer and print must fit ${money(d.budget)}. Then quiet, close to Midtown offices, and a wine list these guests will respect.`}>
        <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
          <Plus aria-hidden /> Add venue
        </Button>
      </PageHeader>

      <Notice tone="neutral" className="mb-6">
        The six seeded venues are fictional samples marked <strong>Sample: verify</strong>. Add your real picks with your own notes, and mark them verified once you have walked the room.
      </Notice>

      <section className="mb-8">
        <SectionTitle
          description={`Scores each venue on seats (${d.seats}), budget (${money(d.budget)}), noise, location and wine. Top 3 with a one-line tradeoff.`}
          action={
            <Button onClick={rank} disabled={loading || !ws.venues.length}>
              {loading ? <Spinner /> : <Sparkles aria-hidden />} {loading ? "Ranking..." : ws.venueRanking ? "Rank again" : "Rank for this dinner"}
            </Button>
          }
        >
          Rank for this dinner
        </SectionTitle>
        {ws.venueRanking?.items.length ? (
          <Card className="p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <SourceBadge source={ws.venueRanking.source} />
              <ApprovalPill approval={ws.venueRanking.approval} />
              <div className="ml-auto">
                <ApproveButton approvalKey="venueRanking" approval={ws.venueRanking.approval} />
              </div>
            </div>
            <ol className="grid gap-3 md:grid-cols-3">
              {ws.venueRanking.items.map((r, i) => {
                const v = ws.venues.find((x) => x.id === r.venueId);
                if (!v) return null;
                const selected = d.venueId === v.id;
                return (
                  <li key={r.venueId} className={cn("flex flex-col rounded-[10px] border p-4", i === 0 ? "border-ink bg-brand-soft/60" : "border-line")}>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-ink-muted">#{i + 1}</span>
                      <span className="tabular text-xl font-bold">{r.score}</span>
                    </div>
                    <p className="mt-1 font-semibold leading-snug">{v.name}</p>
                    <p className="text-xs text-ink-muted">
                      {v.neighborhood} · {v.capacity} seats · {money(v.minSpend)} min
                    </p>
                    <p className="tabular mt-0.5 text-xs font-semibold text-ink-soft">
                      {money(allInCost(v.minSpend, costsOf(ws.dinner)))} all in · {money(allInCost(v.minSpend, costsOf(ws.dinner)) / (ws.dinner.seats || 1))} per seat
                    </p>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-soft">{r.tradeoff}</p>
                    <Button className="mt-3" size="sm" variant={selected ? "subtle" : "dark"} onClick={() => select(v)} disabled={selected}>
                      {selected ? (
                        <>
                          <Check aria-hidden /> Selected
                        </>
                      ) : (
                        "Select venue"
                      )}
                    </Button>
                  </li>
                );
              })}
            </ol>
          </Card>
        ) : (
          <EmptyState icon={<Sparkles />} title="No ranking yet">
            Click Rank for this dinner to score every venue against your seats, budget and the need for a quiet room.
          </EmptyState>
        )}
      </section>

      <section>
        <SectionTitle description={`${filtered.length} of ${ws.venues.length} venues`}>All venues</SectionTitle>
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          <FilterSelect id="f-type" label="Type" value={filters.type} onChange={setF("type")} options={TYPES} />
          <FilterSelect id="f-hood" label="Neighborhood" value={filters.neighborhood} onChange={setF("neighborhood")} options={hoods} />
          <FilterSelect id="f-cap" label="Capacity" value={filters.capacity} onChange={setF("capacity")} options={["10", "12", "14", "16", "20"]} format={(o) => `${o}+ seats`} />
          <FilterSelect id="f-noise" label="Noise" value={filters.noise} onChange={setF("noise")} options={NOISE} />
          <FilterSelect id="f-price" label="Price band" value={filters.price} onChange={setF("price")} options={PRICE} />
          <FilterSelect id="f-wine" label="Wine program" value={filters.wine} onChange={setF("wine")} options={WINE} />
          <FilterSelect id="f-spend" label="Min spend" value={filters.maxSpend} onChange={setF("maxSpend")} options={["2500", "3000", "3500", "4000", "5000"]} format={(o) => `Up to ${money(Number(o))}`} />
        </div>
        {activeFilters ? (
          <Button variant="ghost" size="sm" className="mb-3" onClick={() => setFilters(NO_FILTERS)}>
            Clear {activeFilters} filter{activeFilters > 1 ? "s" : ""}
          </Button>
        ) : null}
        {filtered.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((v) => (
              <VenueCard key={v.id} v={v} selected={d.venueId === v.id} onSelect={() => select(v)} seats={d.seats} budget={d.budget} costs={costsOf(d)} />
            ))}
          </div>
        ) : (
          <EmptyState icon={<MapPin />} title="No venues match these filters" action={<Button variant="outline" size="sm" onClick={() => setFilters(NO_FILTERS)}>Clear filters</Button>} />
        )}
      </section>

      <AddVenueDialog open={adding} onOpenChange={setAdding} />
    </div>
  );
}

function FilterSelect({ id, label, value, onChange, options, format }: { id: string; label: string; value: string; onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void; options: string[]; format?: (o: string) => string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-ink-muted">
        {label}
      </label>
      <Select id={id} value={value} onChange={onChange} className="h-9 text-[13px]">
        <option value="">Any</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {format ? format(o) : o}
          </option>
        ))}
      </Select>
    </div>
  );
}

function VenueCard({ v, selected, onSelect, seats, budget, costs }: { v: Venue; selected: boolean; onSelect: () => void; seats: number; budget: number; costs: DinnerCosts }) {
  const toast = useToast();
  const update = (fn: (x: Venue) => void) =>
    updateWorkspace((w) => {
      const x = w.venues.find((y) => y.id === v.id);
      if (x) fn(x);
    });
  return (
    <Card className={cn("flex flex-col p-4", selected && "border-ink ring-1 ring-ink")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold leading-snug">{v.name}</p>
          <p className="text-xs text-ink-muted">
            {v.type} · {v.neighborhood}
          </p>
        </div>
        {v.verified ? (
          <Badge variant="success">
            <ShieldCheck aria-hidden /> Verified by me
          </Badge>
        ) : (
          <Badge variant="warning">Sample: verify</Badge>
        )}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
        <Spec icon={<Users aria-hidden />} label="Capacity">
          <span className={cn(v.capacity < seats && "text-danger")}>{v.capacity} seats</span>
        </Spec>
        <Spec label="Minimum spend">{money(v.minSpend)}</Spec>
        <Spec label="All in (tax, tip, extras)">
          <span className={cn(allInCost(v.minSpend, costs) > budget && "text-danger")}>{money(allInCost(v.minSpend, costs))}</span>
        </Spec>
        <Spec icon={<Volume2 aria-hidden />} label="Noise">
          {v.noise}
        </Spec>
        <Spec icon={<Wine aria-hidden />} label="Wine">
          {v.wine}
        </Spec>
        <Spec label="Price band">{v.priceBand}</Spec>
      </dl>
      <div className="mt-3">
        <label htmlFor={`notes-${v.id}`} className="text-xs font-semibold text-ink-muted">
          My notes
        </label>
        <Textarea id={`notes-${v.id}`} className="mt-1 min-h-16 text-sm" placeholder="Room has a door? Sommelier? Accessible?" value={v.notes} onChange={(e) => update((x) => (x.notes = e.target.value))} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" variant={selected ? "subtle" : "primary"} onClick={onSelect} disabled={selected}>
          {selected ? (
            <>
              <Check aria-hidden /> Selected
            </>
          ) : (
            "Select venue"
          )}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => update((x) => (x.verified = !x.verified))}>
          {v.verified ? "Mark unverified" : "Mark verified"}
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="ml-auto"
          aria-label={`Remove ${v.name}`}
          onClick={() => {
            updateWorkspace((w) => {
              w.venues = w.venues.filter((x) => x.id !== v.id);
              if (w.dinner.venueId === v.id) w.dinner.venueId = undefined;
              if (w.venueRanking) w.venueRanking.items = w.venueRanking.items.filter((r) => r.venueId !== v.id);
            });
            toast(`${v.name} removed`);
          }}
        >
          <Trash2 aria-hidden />
        </Button>
      </div>
    </Card>
  );
}

function Spec({ icon, label, children }: { icon?: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink-muted [&_svg]:size-3">
        {icon}
        {label}
      </dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

function AddVenueDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const toast = useToast();
  const empty = { name: "", type: TYPES[0], neighborhood: "Midtown", capacity: 14, minSpend: 3000, noise: "Quiet" as NoiseLevel, priceBand: "$$$" as PriceBand, wine: "Good" as WineProgram, notes: "" };
  const [v, setV] = React.useState(empty);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!v.name.trim()) {
      toast("Give the venue a name.", "warning");
      return;
    }
    updateWorkspace((w) => {
      w.venues.unshift({ ...v, id: uid("v"), verified: true, capacity: Number(v.capacity) || 0, minSpend: Number(v.minSpend) || 0 });
    });
    toast(`${v.name} added`);
    setV(empty);
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Add a venue" description="Your real picks. Added venues are marked Verified by me." wide>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="nv-name" className="sm:col-span-2">
            <Input id="nv-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} required autoFocus />
          </Field>
          <Field label="Type" htmlFor="nv-type">
            <Select id="nv-type" value={v.type} onChange={(e) => setV({ ...v, type: e.target.value as VenueType })}>
              {TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Neighborhood" htmlFor="nv-hood">
            <Input id="nv-hood" value={v.neighborhood} onChange={(e) => setV({ ...v, neighborhood: e.target.value })} />
          </Field>
          <Field label="Capacity (seated)" htmlFor="nv-cap">
            <Input id="nv-cap" type="number" inputMode="numeric" min={1} value={v.capacity} onChange={(e) => setV({ ...v, capacity: Number(e.target.value) })} />
          </Field>
          <Field label="Minimum spend (USD)" htmlFor="nv-min">
            <Input id="nv-min" type="number" inputMode="numeric" min={0} step={100} value={v.minSpend} onChange={(e) => setV({ ...v, minSpend: Number(e.target.value) })} />
          </Field>
          <Field label="Noise" htmlFor="nv-noise">
            <Select id="nv-noise" value={v.noise} onChange={(e) => setV({ ...v, noise: e.target.value as NoiseLevel })}>
              {NOISE.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Wine program" htmlFor="nv-wine">
            <Select id="nv-wine" value={v.wine} onChange={(e) => setV({ ...v, wine: e.target.value as WineProgram })}>
              {WINE.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Price band" htmlFor="nv-price">
            <Select id="nv-price" value={v.priceBand} onChange={(e) => setV({ ...v, priceBand: e.target.value as PriceBand })}>
              {PRICE.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="My notes" htmlFor="nv-notes" className="sm:col-span-2">
            <Textarea id="nv-notes" value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} placeholder="Private room with a door, sommelier, step-free access..." />
          </Field>
          <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="submit">
              <Plus aria-hidden /> Add venue
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
