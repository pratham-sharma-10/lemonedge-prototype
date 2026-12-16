import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ApprovalStatus } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const OWNER_NAME = "Pratham";

export function money(n: number, opts: { compact?: boolean } = {}) {
  if (!Number.isFinite(n)) return "$0";
  if (opts.compact && Math.abs(n) >= 1000) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(n);
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);
}

export function pct(n: number, digits = 0) {
  if (!Number.isFinite(n)) return "0%";
  return `${(n * 100).toFixed(digits)}%`;
}

/** Parse YYYY-MM-DD as a local calendar date (no timezone drift). */
export function parseDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function toISODate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(iso: string, days: number) {
  const d = parseDate(iso) ?? new Date(2027, 0, 1);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function formatDate(iso: string, style: "long" | "short" = "long") {
  const d = parseDate(iso);
  if (!d) return "Date not set";
  return d.toLocaleDateString("en-US", {
    weekday: style === "long" ? "long" : "short",
    day: "numeric",
    month: style === "long" ? "long" : "short",
    year: "numeric",
  });
}

export function formatTime(hhmm: string) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm ?? "");
  if (!m) return hhmm || "";
  const h = Number(m[1]);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m[2]}${suffix}`;
}

export function formatTimestamp(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-US", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Quarter-end windows to avoid: the last 2 weeks of Mar, Jun, Sep, Dec
 * and the first 2 weeks after (Jan, Apr, Jul, Oct 1 to 14).
 */
export function quarterEndWarning(iso: string): string | null {
  const d = parseDate(iso);
  if (!d) return null;
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const daysInMonth = new Date(d.getFullYear(), month, 0).getDate();
  if ([3, 6, 9, 12].includes(month) && day > daysInMonth - 14) {
    return "This date falls in the last two weeks of a quarter. Finance leaders are deep in quarter-end close and most will decline. Pick another week.";
  }
  if ([1, 4, 7, 10].includes(month) && day <= 14) {
    return "This date falls in the first two weeks after quarter-end, when CFOs are finishing the close and LP reporting. Pick a date after the 14th.";
  }
  return null;
}

/** Next Thursday at least `minDays` after `fromIso` that avoids quarter-end windows. */
export function nextSafeThursday(fromIso: string, minDays: number) {
  let iso = addDays(fromIso, minDays);
  for (let i = 0; i < 120; i++) {
    const d = parseDate(iso)!;
    if (d.getDay() === 4 && !quarterEndWarning(iso)) return iso;
    iso = addDays(iso, 1);
  }
  return iso;
}

let counter = 0;
export function uid(prefix = "id") {
  counter += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}${counter}`;
}

export function draftApproval(): ApprovalStatus {
  return { state: "draft" };
}

export function approvedNow(): ApprovalStatus {
  return { state: "approved", approvedAt: new Date().toISOString(), approvedBy: OWNER_NAME };
}

export function firstName(name: string) {
  return (name || "").trim().split(/\s+/)[0] || name;
}

export function initials(name: string) {
  return (name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

/** True inside the single-file preview build, where downloads and printing are blocked. */
export function isPreview() {
  return typeof window !== "undefined" && (window as unknown as { __CLOSE_TABLE_PREVIEW__?: boolean }).__CLOSE_TABLE_PREVIEW__ === true;
}

/** Saves a file. In the preview build, where downloads are blocked, copies the text instead. */
export function downloadFile(filename: string, content: string, mime: string): "downloaded" | "copied" {
  if (isPreview()) {
    void copyText(content);
    return "copied";
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function slugify(s: string) {
  return (s || "close-table")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}
