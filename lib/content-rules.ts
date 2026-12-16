// Content rules for public posts. Enforced in prompts AND in code after generation.
import type { ContentPack, Workspace } from "./types";

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}\u{FE0F}]/gu;
const HYPE_WORDS = ["game-changer", "game changer", "revolutionary", "revolutionize", "disrupt", "cutting-edge", "best-in-class", "synergy", "unleash", "supercharge", "skyrocket", "rockstar", "world-class", "next-level"];

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Names that must never appear in public content: guests, host, firms. */
export function forbiddenTerms(ws: Pick<Workspace, "guests" | "dinner">): string[] {
  const terms = new Set<string>();
  for (const g of ws.guests) {
    if (g.name) {
      terms.add(g.name);
      const parts = g.name.split(/\s+/).filter((p) => p.length > 2);
      if (parts.length > 1) terms.add(parts[parts.length - 1]); // surname
    }
    if (g.firm) terms.add(g.firm);
  }
  if (ws.dinner.hostName) {
    terms.add(ws.dinner.hostName);
    const parts = ws.dinner.hostName.split(/\s+/).filter((p) => p.length > 2);
    if (parts.length > 1) terms.add(parts[parts.length - 1]);
  }
  if (ws.dinner.hostFirm) terms.add(ws.dinner.hostFirm);
  // Longest first so full names are replaced before surnames.
  return [...terms].filter((t) => t.trim().length > 2).sort((a, b) => b.length - a.length);
}

export function stripDashes(s: string) {
  return s
    .replace(/\s*\u2014\s*/g, ", ")
    .replace(/\s*\u2013\s*/g, " to ")
    .replace(/,\s*,/g, ",");
}

/** Remove names, firm names, identifying figures, em dashes (and emojis when asked). */
export function sanitizePublic(text: string, terms: string[], opts: { noEmoji?: boolean } = {}): string {
  let out = text ?? "";
  for (const t of terms) {
    const re = new RegExp(`\\b${escapeRe(t)}('s)?\\b`, "gi");
    out = out.replace(re, (_m, poss) => (poss ? "one leader's" : "one leader"));
  }
  // Identifying figures: dollar amounts with B/M/bn, and numbered funds ("Fund IV").
  out = out.replace(/\$\s?\d[\d,.]*\s?(bn|billion|b|m|mm|million)\b/gi, "a significant amount");
  out = out.replace(/\bFund\s+(?:[IVXLC]+|\d+)\b/g, "a recent fund");
  out = stripDashes(out);
  if (opts.noEmoji) out = out.replace(EMOJI_RE, "");
  return out.replace(/[ \t]{2,}/g, " ").trim();
}

export interface ContentCheck {
  label: string;
  ok: boolean;
  detail?: string;
}

export function checkText(text: string, terms: string[], opts: { maxChars?: number; noEmoji?: boolean; perPostMax?: number; posts?: string[] }): ContentCheck[] {
  const lower = text.toLowerCase();
  const nameHits = terms.filter((t) => new RegExp(`\\b${escapeRe(t.toLowerCase())}\\b`).test(lower));
  const checks: ContentCheck[] = [
    { label: "No guest or firm names", ok: nameHits.length === 0, detail: nameHits.length ? `Found: ${nameHits.slice(0, 3).join(", ")}` : undefined },
    { label: "No em dashes", ok: !/[\u2014]/.test(text) },
    { label: "No hype words", ok: !HYPE_WORDS.some((w) => lower.includes(w)), detail: HYPE_WORDS.filter((w) => lower.includes(w)).join(", ") || undefined },
    { label: "No identifying figures", ok: !/\$\s?\d[\d,.]*\s?(bn|billion|b|m|mm|million)\b/i.test(text) && !/\bFund\s+(?:[IVXLC]+|\d+)\b/.test(text) },
  ];
  if (opts.noEmoji) {
    EMOJI_RE.lastIndex = 0;
    checks.push({ label: "No emojis", ok: !EMOJI_RE.test(text) });
  }
  if (opts.maxChars) checks.push({ label: `Under ${opts.maxChars.toLocaleString()} characters`, ok: text.length <= opts.maxChars, detail: `${text.length.toLocaleString()} characters` });
  if (opts.posts && opts.perPostMax) {
    const over = opts.posts.filter((p) => p.length > opts.perPostMax!).length;
    checks.push({ label: `Every post under ${opts.perPostMax} characters`, ok: over === 0, detail: over ? `${over} post(s) too long` : undefined });
    checks.push({ label: "4 to 6 posts", ok: opts.posts.length >= 4 && opts.posts.length <= 6 });
  }
  return checks;
}

/** Hard-enforce the rules on a whole content pack (used on AI and template output). */
export function enforcePackRules(
  pack: { linkedin: string; xThread: string[]; videoHooks: { hook: string; outline: string[] }[]; hostQuote: string },
  terms: string[],
) {
  const clampPost = (p: string) => (p.length <= 280 ? p : p.slice(0, 276).replace(/\s+\S*$/, "") + "...");
  let thread = pack.xThread.map((p) => sanitizePublic(p, terms, { noEmoji: true })).filter(Boolean);
  if (thread.length > 6) thread = thread.slice(0, 6);
  const total = thread.length;
  thread = thread.map((p, i) => clampPost(/^\d+\s*\/\s*\d+/.test(p) || /^\d+\//.test(p) ? p : `${i + 1}/${total} ${p}`));
  let linkedin = sanitizePublic(pack.linkedin, terms, { noEmoji: true });
  if (linkedin.length > 1300) linkedin = linkedin.slice(0, 1296).replace(/\s+\S*$/, "") + "...";
  return {
    linkedin,
    xThread: thread,
    videoHooks: pack.videoHooks.map((v) => ({
      hook: sanitizePublic(v.hook, terms, { noEmoji: true }),
      outline: v.outline.map((o) => sanitizePublic(o, terms, { noEmoji: true })),
    })),
    // The host quote request is private, so names are fine; still no em dashes.
    hostQuote: stripDashes(pack.hostQuote),
  };
}

export function packChecks(pack: ContentPack, terms: string[]) {
  return {
    linkedin: checkText(pack.linkedin.value, terms, { maxChars: 1300, noEmoji: true }),
    xThread: checkText(pack.xThread.value.join("\n"), terms, { posts: pack.xThread.value, perPostMax: 280, noEmoji: true }),
    videoHooks: checkText(pack.videoHooks.value.map((v) => `${v.hook} ${v.outline.join(" ")}`).join("\n"), terms, { noEmoji: true }),
  };
}
