"use client";
import { useSyncExternalStore } from "react";
import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { OutputSource } from "@/lib/types";

interface Status {
  live: boolean;
  model: string | null;
  loaded: boolean;
}
let status: Status = { live: false, model: null, loaded: false };
const subs = new Set<() => void>();
let started = false;

function start() {
  if (started) return;
  started = true;
  fetch("/api/ai/status")
    .then((r) => r.json())
    .then((j) => {
      status = { live: !!j.live, model: j.model ?? null, loaded: true };
    })
    .catch(() => {
      status = { live: false, model: null, loaded: true };
    })
    .finally(() => subs.forEach((s) => s()));
}

const SERVER: Status = { live: false, model: null, loaded: false };

export function useAIStatus(): Status {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      start();
      return () => subs.delete(cb);
    },
    () => status,
    () => SERVER,
  );
}

export function AIBadge({ className }: { className?: string }) {
  const s = useAIStatus();
  if (!s.loaded) return <Badge variant="outline" className={className}>AI: checking</Badge>;
  return s.live ? (
    <Badge variant="dark" className={className} title={s.model ? `Model: ${s.model}` : undefined}>
      <span className="size-1.5 rounded-full bg-brand" aria-hidden /> AI: live
    </Badge>
  ) : (
    <Badge variant="outline" className={className} title="No API key set. Every AI feature uses high-quality templates built from your dinner data.">
      <span className="size-1.5 rounded-full bg-ink-muted" aria-hidden /> AI: demo mode
    </Badge>
  );
}

export function SourceBadge({ source }: { source?: OutputSource }) {
  if (!source) return null;
  return source === "ai" ? (
    <Badge variant="info">
      <Sparkles aria-hidden /> Drafted by AI
    </Badge>
  ) : (
    <Badge variant="neutral">Template draft</Badge>
  );
}
