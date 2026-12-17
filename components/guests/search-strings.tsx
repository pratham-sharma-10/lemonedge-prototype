"use client";
import { Search, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CopyButton } from "@/components/copy-button";
import { Notice } from "@/components/misc";
import { searchStrings } from "@/lib/fallbacks";
import type { Dinner } from "@/lib/types";

function Block({ title, value }: { title: string; value: string }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</p>
        <CopyButton text={value} />
      </div>
      <pre className="whitespace-pre-wrap break-words rounded-lg border border-line bg-surface/70 p-3 font-mono text-[12px] leading-relaxed text-ink">{value}</pre>
    </div>
  );
}

export function SearchStringsPanel({ dinner }: { dinner: Dinner }) {
  const s = searchStrings(dinner.topic, dinner.topicPresetId, dinner.city);
  return (
    <Card id="search">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Search className="size-4" aria-hidden /> Find more people: search strings
        </CardTitle>
        <CardDescription>Ready to paste into LinkedIn Sales Navigator and X advanced search, built from the topic and target roles.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Notice tone="info" icon={<ShieldCheck aria-hidden />}>
          Search strings help you find people yourself. This tool does not scrape LinkedIn or X.
        </Notice>
        <Block title="LinkedIn Sales Navigator: roles and sector" value={s.linkedin} />
        <Block title="LinkedIn Sales Navigator: plus the topic" value={s.linkedinTopic} />
        <Block title="X advanced search" value={s.x} />
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Sales Navigator filters</p>
            <CopyButton text={s.filters.join("\n")} />
          </div>
          <ul className="space-y-1 rounded-lg border border-line bg-surface/70 p-3 text-[13px] text-ink-soft">
            {s.filters.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
