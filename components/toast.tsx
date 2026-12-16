"use client";
import * as React from "react";
import { CheckCircle2, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "success" | "info" | "warning";
interface ToastItem {
  id: number;
  message: string;
  tone: Tone;
}

const ToastContext = React.createContext<(message: string, tone?: Tone) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([]);
  const nextId = React.useRef(1);
  const push = React.useCallback((message: string, tone: Tone = "success") => {
    const id = nextId.current++;
    setItems((xs) => [...xs.slice(-2), { id, message, tone }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), tone === "warning" ? 6000 : 3200);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div aria-live="polite" role="status" className="no-print pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6">
        {items.map((t) => {
          const Icon = t.tone === "success" ? CheckCircle2 : t.tone === "warning" ? TriangleAlert : Info;
          return (
            <div key={t.id} className={cn("pointer-events-auto flex max-w-md items-start gap-2 rounded-full bg-ink px-4 py-2.5 text-sm text-white shadow-lg")}>
              <Icon className={cn("mt-0.5 size-4 shrink-0", t.tone === "success" ? "text-brand" : t.tone === "warning" ? "text-brand-light" : "text-white")} aria-hidden />
              <span>{t.message}</span>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return React.useContext(ToastContext);
}
