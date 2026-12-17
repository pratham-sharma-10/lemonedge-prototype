"use client";
import { useSyncExternalStore } from "react";
import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { OutputSource } from "@/lib/types";
import { isPreview } from "@/lib/utils";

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
  if (isPreview()) {
    // Preview build has no server: always demo mode.
    status = { live: false, model: null, loaded: true };
    queueMicrotask(() => subs.forEach((s) => s()));
    return;
  }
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
  if (!s.live && isPreview())
    return (
      <Badge variant="outline" className={className} title="This preview runs without a server, so AI buttons use templates. Deployed with an API key, the same buttons call Claude.">
        <span className="size-1.5 rounded-full bg-brand" aria-hidden /> AI: preview (templates)
      </Badge>
    );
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
