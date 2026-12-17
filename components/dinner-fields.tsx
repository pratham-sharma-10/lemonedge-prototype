"use client";
import { TriangleAlert } from "lucide-react";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Notice } from "@/components/misc";
import type { Audience, Dinner } from "@/lib/types";
import { TOPIC_PRESETS } from "@/lib/presets";
import { cn, quarterEndWarning } from "@/lib/utils";

export type DinnerFieldValues = Pick<Dinner, "name" | "topic" | "topicPresetId" | "date" | "time" | "city" | "seats" | "budget" | "audience" | "hostName" | "hostRole" | "hostFirm">;

export function DinnerFields({
  value,
  onChange,
  idPrefix = "d",
  lemonEdgeCount = 2,
}: {
  value: DinnerFieldValues;
  onChange: (patch: Partial<DinnerFieldValues>) => void;
  idPrefix?: string;
  lemonEdgeCount?: number;
}) {
  const guests = Math.max(1, value.seats - lemonEdgeCount);
  const id = (k: string) => `${idPrefix}-${k}`;
  const warning = quarterEndWarning(value.date);
  const isCustom = !value.topicPresetId;
  return (
    <div className="space-y-6">
      <Field label="Dinner name" htmlFor={id("name")}>
        <Input id={id("name")} value={value.name} onChange={(e) => onChange({ name: e.target.value })} placeholder="The Close Table, Vol. 2" required />
      </Field>

      <fieldset>
        <legend className="text-[13px] font-semibold text-ink">Topic</legend>
        <p className="mt-0.5 text-xs text-ink-muted">One real pain point. Pick a preset or write your own.</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {TOPIC_PRESETS.map((p) => {
            const checked = value.topicPresetId === p.id;
            return (
              <label key={p.id} className={cn("flex cursor-pointer items-start gap-2.5 rounded-[10px] border p-3 text-sm transition-colors", checked ? "border-ink bg-brand-soft" : "border-line hover:bg-surface")}>
                <input type="radio" name={id("topic")} className="mt-0.5 accent-[#0b0b0c]" checked={checked} onChange={() => onChange({ topicPresetId: p.id, topic: p.label })} />
                <span className="font-medium leading-snug">{p.label}</span>
              </label>
            );
          })}
          <label className={cn("flex cursor-pointer items-start gap-2.5 rounded-[10px] border p-3 text-sm transition-colors", isCustom ? "border-ink bg-brand-soft" : "border-line hover:bg-surface")}>
            <input type="radio" name={id("topic")} className="mt-0.5 accent-[#0b0b0c]" checked={isCustom} onChange={() => onChange({ topicPresetId: undefined, topic: isCustom ? value.topic : "" })} />
            <span className="font-medium leading-snug">Write your own</span>
          </label>
        </div>
        {isCustom ? (
          <div className="mt-3">
            <label htmlFor={id("topic-custom")} className="sr-only">
              Your topic
            </label>
            <Textarea id={id("topic-custom")} value={value.topic} onChange={(e) => onChange({ topic: e.target.value })} placeholder="For example: Managing co-investment allocations without the spreadsheet chaos" className="min-h-16" />
          </div>
        ) : null}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Date" htmlFor={id("date")}>
          <Input id={id("date")} type="date" value={value.date} onChange={(e) => onChange({ date: e.target.value })} aria-describedby={warning ? id("date-warning") : undefined} />
        </Field>
        <Field label="Time" htmlFor={id("time")}>
          <Input id={id("time")} type="time" value={value.time} onChange={(e) => onChange({ time: e.target.value })} />
        </Field>
        <Field label="City" htmlFor={id("city")}>
          <Input id={id("city")} value={value.city} onChange={(e) => onChange({ city: e.target.value })} />
        </Field>
        <Field label="Audience" htmlFor={id("audience")}>
          <Select id={id("audience")} value={value.audience} onChange={(e) => onChange({ audience: e.target.value as Audience })}>
            <option>Prospects</option>
            <option>Existing clients</option>
            <option>Mixed</option>
          </Select>
        </Field>
      </div>
      {warning ? (
        <div id={id("date-warning")}>
          <Notice tone="warning" icon={<TriangleAlert aria-hidden />}>
            <strong>Quarter-end window.</strong> {warning}
          </Notice>
        </div>
      ) : null}

      <div className="rounded-[10px] border border-brand bg-brand-soft/50 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-[13px] font-semibold text-ink">Your inputs</p>
          <p className="text-xs text-ink-muted">Sample values from the case study. Change them and every page recalculates.</p>
        </div>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Finance leaders at the table" htmlFor={id("guests")} hint={`Host included. Plus ${lemonEdgeCount} from LemonEdge = ${guests + lemonEdgeCount} seats.`}>
            <Input
              id={id("guests")}
              type="number"
              inputMode="numeric"
              min={4}
              max={30}
              value={guests}
              onChange={(e) => {
                const n = Math.min(30, Math.max(4, Math.round(Number(e.target.value) || 0)));
                onChange({ seats: n + lemonEdgeCount });
              }}
            />
          </Field>
          <Field label="Budget, all in (USD)" htmlFor={id("budget")} hint="Food, wine, tax, tip, photographer and print.">
            <Input id={id("budget")} type="number" inputMode="numeric" min={0} step={100} value={value.budget} onChange={(e) => onChange({ budget: Math.max(0, Number(e.target.value) || 0) })} />
          </Field>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Host name" htmlFor={id("host")} hint="A respected client or partner CFO, not sales.">
          <Input id={id("host")} value={value.hostName} onChange={(e) => onChange({ hostName: e.target.value })} />
        </Field>
        <Field label="Host role" htmlFor={id("host-role")}>
          <Input id={id("host-role")} value={value.hostRole} onChange={(e) => onChange({ hostRole: e.target.value })} />
        </Field>
        <Field label="Host firm" htmlFor={id("host-firm")}>
          <Input id={id("host-firm")} value={value.hostFirm} onChange={(e) => onChange({ hostFirm: e.target.value })} />
        </Field>
      </div>
    </div>
  );
}
