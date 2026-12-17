// Quotes & posts: gather what guests said, keep their permission next to every quote,
// and turn approved quotes into social posts. Attribution is decided here, in code,
// never by the model.
import type { GatherQuotesInput, GatherQuotesOutput, QuotePostsInput, QuotePostsOutput } from "./ai-contracts";
import type { FirmType, Guest, QuotePermission, VoiceQuote, Workspace } from "./types";
import { checkText, forbiddenTerms, sanitizePublic, stripDashes, type ContentCheck } from "./content-rules";
import { parseNotes } from "./fallbacks";
import { topicPhrase } from "./presets";
import { firstName, formatDate } from "./utils";

export const PERMISSIONS: { value: QuotePermission; label: string; hint: string }[] = [
  { value: "Ask first", label: "Ask first", hint: "No permission yet. Cannot be used in a post." },
  { value: "Named", label: "Named", hint: "They agreed in writing to be quoted with name, title and firm." },
  { value: "Anonymous", label: "Anonymous", hint: "Quoted by role only, for example \"CFO, private equity firm\"." },
  { value: "Do not use", label: "Do not use", hint: "They asked us not to share it." },
];

/* ------------------------------ Attribution ------------------------------ */

const TITLE_SHORT: [RegExp, string][] = [
  [/chief financial officer/i, "CFO"],
  [/chief operating officer/i, "COO"],
  [/chief executive officer/i, "CEO"],
];

export function shortTitle(title: string) {
  for (const [re, s] of TITLE_SHORT) if (re.test(title)) return s;
  return title.trim();
}

const FIRM_PHRASE: Record<FirmType, string> = {
  PE: "private equity firm",
  "Fund admin": "fund administrator",
  "Family office": "family office",
  VC: "venture capital firm",
};

export interface Person {
  id: string;
  name: string;
  title: string;
  firm: string;
  firmType: FirmType;
}

/** Attendees plus the host, as people a quote can belong to. */
export function quotePeople(ws: Workspace): Person[] {
  const people: Person[] = ws.guests
    .filter((g) => g.status === "Attended" || g.status === "Accepted")
    .map((g: Guest) => ({ id: g.id, name: g.name, title: g.title, firm: g.firm, firmType: g.firmType }));
  if (ws.dinner.hostName.trim()) {
    people.unshift({ id: "host", name: ws.dinner.hostName, title: ws.dinner.hostRole || "Host", firm: ws.dinner.hostFirm, firmType: "PE" });
  }
  return people;
}

/** "CFO, private equity firm": a description that never identifies the person. */
export function roleDescriptor(p?: Person) {
  if (!p) return "Finance leader, private markets";
  return `${shortTitle(p.title)}, ${FIRM_PHRASE[p.firmType]}`;
}

/** "A CFO at a private equity firm": how table insights are credited. */
export function insightCredit(p?: Person) {
  if (!p) return "A finance leader at the table";
  const t = shortTitle(p.title);
  const article = /^[aeiou]/i.test(t) && t !== t.toUpperCase() ? "An" : "A";
  return `${article} ${t} at a ${FIRM_PHRASE[p.firmType]}`;
}

/** Can this quote appear in a public post at all? */
export function isUsable(q: VoiceQuote) {
  return q.permission === "Named" || q.permission === "Anonymous";
}

/**
 * The credit line printed under a quote, or null if it may not be used.
 * Insights from the table are never named, whatever the permission says.
 */
export function attributionFor(q: VoiceQuote, people: Person[]): string | null {
  if (!isUsable(q)) return null;
  const p = people.find((x) => x.id === q.guestId);
  if (q.kind === "Insight") return insightCredit(p);
  if (q.permission === "Named" && p) return `${p.name}, ${shortTitle(p.title)}, ${p.firm}`;
  return roleDescriptor(p);
}

/** Forbidden names for public posts, minus the people who agreed to be named in this post. */
export function postForbiddenTerms(ws: Workspace, used: VoiceQuote[]) {
  const people = quotePeople(ws);
  const allowed = used
    .filter((q) => q.kind === "Testimonial" && q.permission === "Named")
    .map((q) => people.find((p) => p.id === q.guestId))
    .filter((p): p is Person => !!p)
    .flatMap((p) => [p.name.toLowerCase(), p.firm.toLowerCase()]);
  return forbiddenTerms(ws).filter((t) => !allowed.some((a) => a.includes(t.toLowerCase())));
}

/* --------------------------------- Gather -------------------------------- */

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, " ")
    .trim();

function matchPerson(label: string, people: GatherQuotesInput["people"]): string {
  const l = label.toLowerCase().replace(/\(.*?\)/g, "").trim();
  if (!l) return "";
  const full = people.find((p) => l.includes(p.name.toLowerCase()));
  if (full) return full.id;
  const first = l.split(/\s+/)[0];
  const byFirst = people.filter((p) => p.name.toLowerCase().split(/\s+/)[0] === first);
  return byFirst.length === 1 ? byFirst[0].id : "";
}

/** Read the guest's own words about how a quote may be used. */
export function readPermission(text: string, origin: "Reply" | "Feedback form"): { permission: QuotePermission; note: string } {
  if (origin === "Feedback form") {
    const ans = /anonymous(?:ly)?\?\s*(?:\n\s*)?a:\s*(yes|no)\b/i.exec(text);
    if (ans) return ans[1].toLowerCase() === "yes" ? { permission: "Anonymous", note: "Ticked yes to being quoted anonymously on the feedback form." } : { permission: "Do not use", note: "Ticked no to being quoted on the feedback form." };
  }
  // Read only their own words around the quote, not the quote itself.
  const outside = text.replace(/["\u201c][^"\u201d]*["\u201d]/g, " ");
  const sentences = outside.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
  const find = (re: RegExp) => sentences.find((s) => re.test(s.toLowerCase())) ?? "";
  let note = find(/keep (this|it) between us|do not (share|use|publish)|don't (share|use|publish)|not for (publication|sharing)|please don't quote/);
  if (note) return { permission: "Do not use", note };
  note = find(/see (it|the post|the wording) first|run it by me|check with me|let me (see|review)|before (it|anything) goes/);
  if (note) return { permission: "Ask first", note };
  note = find(/anonymous(ly)?|without my name|no names?/);
  if (note && !/anonymously\?\s*(a:\s*)?no\b/i.test(text)) return { permission: "Anonymous", note };
  note = find(/with my name|use my name|fine to quote me|happy for you to (use|quote)|you can quote me|quote me/);
  if (note) return { permission: "Named", note };
  return { permission: "Ask first", note: "" };
}

const POSITIVE = /useful|valuable|best|learn|came away|walked (in|out)|plan|candid|honest|rare|worth|recommend|conversation/i;

/** Deterministic quote gatherer: used without an API key and as the AI fallback. */
export function fallbackGatherQuotes({ notes, replies, people }: GatherQuotesInput): GatherQuotesOutput {
  const out: GatherQuotesOutput["quotes"] = [];

  // 1) Replies and feedback forms, split into blocks by "From:" and "Feedback form" lines.
  const blocks: { speaker: string; origin: "Reply" | "Feedback form"; lines: string[] }[] = [];
  for (const raw of (replies || "").split(/\r?\n/)) {
    const line = raw.trim();
    const from = /^(?:from|reply from)\s*:\s*(.+)$/i.exec(line);
    if (from) {
      blocks.push({ speaker: from[1], origin: "Reply", lines: [] });
      continue;
    }
    if (/^feedback form\b/i.test(line)) {
      blocks.push({ speaker: "", origin: "Feedback form", lines: [] });
      continue;
    }
    if (!blocks.length) blocks.push({ speaker: "", origin: "Reply", lines: [] });
    if (line) blocks[blocks.length - 1].lines.push(line);
  }
  for (const b of blocks) {
    const text = b.lines.join("\n");
    if (!text.trim()) continue;
    const personId = matchPerson(b.speaker, people);
    const perm = readPermission(text, b.origin);
    const quoted = [...text.matchAll(/["\u201c]([^"\u201d]{20,400})["\u201d]/g)].map((m) => m[1].trim());
    let found = quoted;
    if (!found.length && b.origin === "Feedback form") {
      found = b.lines
        .filter((l) => /^a:\s*/i.test(l))
        .map((l) => l.replace(/^a:\s*/i, "").trim())
        .filter((a) => a.length >= 30);
    }
    if (!found.length) {
      const s = text.split(/(?<=[.!?])\s+/).find((x) => x.length >= 30 && x.length <= 300 && POSITIVE.test(x));
      if (s) found = [s.trim()];
    }
    for (const q of found) {
      out.push({ text: q, personId, kind: "Testimonial", origin: b.origin, permission: perm.permission, permissionNote: perm.note });
    }
  }

  // 2) Your notes: points people made at the table become anonymous insights.
  const parsed = parseNotes(notes);
  const who = parsed.sections.find((s) => /who said what/i.test(s.heading));
  for (const b of who?.bullets ?? []) {
    const idx = b.indexOf(":");
    if (idx < 1) continue;
    const said = /\bsaid (?:that )?(.+)$/i.exec(b.slice(idx + 1));
    if (!said) continue;
    let text = said[1].trim().replace(/;.*$/, "").replace(/[.;,]?$/, ".");
    text = text.charAt(0).toUpperCase() + text.slice(1);
    if (text.length < 20) continue;
    out.push({
      text,
      personId: matchPerson(b.slice(0, idx), people),
      kind: "Insight",
      origin: "Notes",
      permission: "Anonymous",
      permissionNote: "Said at the table. Chatham House Rule: shared without a name.",
    });
  }
  return { quotes: out };
}

/** Merge newly gathered quotes into the bank, skipping ones already there. */
export function mergeQuotes(existing: VoiceQuote[], found: GatherQuotesOutput["quotes"], makeId: () => string): { quotes: VoiceQuote[]; added: number } {
  const seen = new Set(existing.map((q) => norm(q.text)));
  const next = [...existing];
  let added = 0;
  for (const f of found) {
    const key = norm(f.text);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    next.push({
      id: makeId(),
      text: f.text.trim(),
      guestId: f.personId || undefined,
      kind: f.kind,
      origin: f.origin,
      permission: f.kind === "Insight" ? "Anonymous" : f.permission,
      permissionNote: f.permissionNote || undefined,
      selected: f.kind === "Testimonial" ? f.permission === "Named" || f.permission === "Anonymous" : false,
    });
    added++;
  }
  // Insights picked by default: the first three, so posts have substance. Skip anyone
  // who is named in a testimonial, so an insight can never be traced back to them.
  if (!existing.length) {
    const named = new Set(next.filter((q) => q.selected && q.kind === "Testimonial" && q.permission === "Named").map((q) => q.guestId));
    next
      .filter((q) => q.kind === "Insight" && !(q.guestId && named.has(q.guestId)))
      .slice(0, 3)
      .forEach((q) => (q.selected = true));
  }
  return { quotes: next, added };
}

/** Keep only what the model may return: real people, and testimonials that are word for word. */
export function validateGathered(out: GatherQuotesOutput, input: GatherQuotesInput): GatherQuotesOutput {
  const ids = new Set(input.people.map((p) => p.id));
  const source = norm(input.replies);
  return {
    quotes: out.quotes
      .filter((q) => q.text && q.text.trim().length >= 12)
      .filter((q) => q.kind === "Insight" || source.includes(norm(q.text).replace(/^"|"$/g, "")))
      .map((q) => ({ ...q, personId: ids.has(q.personId) ? q.personId : "", permission: q.kind === "Insight" ? "Anonymous" : q.permission })),
  };
}

/* ---------------------------------- Posts -------------------------------- */

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const unquote = (s: string) => s.replace(/^["\u201c]|["\u201d]$/g, "").trim();

/** Deterministic post drafts from approved quotes. */
export function fallbackQuotePosts({ dinner, quotes, themes, forbidden, attendeeCount }: QuotePostsInput): QuotePostsOutput {
  const phrase = topicPhrase(dinner.topic, dinner.topicPresetId);
  const n = attendeeCount > 0 ? attendeeCount : dinner.seats || 12;
  const testimonials = quotes.filter((q) => q.kind === "Testimonial");
  const insights = quotes.filter((q) => q.kind === "Insight");
  const fallbackThemes = themes.length ? themes : ["The close is a data problem, not an accounting problem", "Spreadsheets are a key-person risk", "Peers trust peers"];

  const li: string[] = [];
  li.push(testimonials.length ? "What private markets finance leaders said after our last dinner." : `What ${n} private markets CFOs said at our last dinner.`);
  li.push("");
  li.push(`We host small, off-the-record dinners for CFOs and COOs in private markets. No slides and no pitch, just one honest conversation about ${phrase}.`);
  li.push("");
  for (const q of testimonials.slice(0, 3)) {
    li.push(`"${unquote(q.text)}"`, q.attribution, "");
  }
  if (insights.length) {
    li.push("A few lines from the table, shared without names as always:", "");
    insights.slice(0, 3).forEach((q) => li.push(`- ${unquote(q.text)}`));
    li.push("");
  }
  li.push("Thank you to our host and to everyone who gave up an evening to compare notes so openly.");
  li.push("");
  li.push("If you lead finance or operations at a private markets firm and would like a seat at the next one, send me a message.");
  let linkedin = li.join("\n");

  const best = [...testimonials].sort((a, b) => a.text.length - b.text.length)[0];
  const tail = ` From our off-the-record CFO dinner on ${phrase}.`;
  let x = best
    ? `"${unquote(best.text)}" ${best.attribution}.${tail}`
    : insights[0]
      ? `${insights[0].attribution}: "${unquote(insights[0].text)}"${tail}`
      : `${n} private markets CFOs, one table, no slides.${tail}`;
  if (x.length > 270 && best) x = `"${unquote(best.text)}" ${best.attribution}.`;

  const carousel: string[] = [];
  carousel.push(`${n} private markets CFOs. One table. No slides. Here is what we heard about ${phrase}.`);
  const points = insights.length ? insights.slice(0, 3).map((q) => unquote(q.text)) : fallbackThemes.slice(0, 3).map((t) => cap(t));
  points.forEach((p, i) => carousel.push(`${i + 1}. ${p}`));
  if (best) carousel.push(`"${unquote(best.text)}"\n${best.attribution}`);
  carousel.push("Want a seat at the next one? Send us a message.");

  linkedin = sanitizePublic(linkedin, forbidden, { noEmoji: true });
  return {
    linkedin: linkedin.length > 1300 ? linkedin.slice(0, 1296).replace(/\s+\S*$/, "") + "..." : linkedin,
    x: sanitizePublic(x, forbidden, { noEmoji: true }),
    carousel: carousel.map((c) => sanitizePublic(c, forbidden, { noEmoji: true })),
  };
}

/** Build the post-generation input from the selected, usable quotes. */
export function quotePostsInput(ws: Workspace, attendeeCount: number): { input: QuotePostsInput; used: VoiceQuote[] } {
  const people = quotePeople(ws);
  const used = (ws.quotes ?? []).filter((q) => q.selected && isUsable(q));
  const themes = parseNotes(ws.notes).themes.map((t) => t.label);
  return {
    used,
    input: {
      dinner: {
        name: ws.dinner.name,
        topic: ws.dinner.topic,
        topicPresetId: ws.dinner.topicPresetId,
        date: ws.dinner.date,
        time: ws.dinner.time,
        city: ws.dinner.city,
        seats: ws.dinner.seats,
        budget: ws.dinner.budget,
        audience: ws.dinner.audience,
        hostName: ws.dinner.hostName,
        hostRole: ws.dinner.hostRole,
        hostFirm: ws.dinner.hostFirm,
      },
      quotes: used.map((q) => ({ id: q.id, text: q.text, attribution: attributionFor(q, people) ?? "", kind: q.kind })),
      themes,
      forbidden: postForbiddenTerms(ws, used),
      attendeeCount,
    },
  };
}

/* --------------------------------- Checks -------------------------------- */

export function socialChecks(ws: Workspace, text: string, opts: { maxChars?: number } = {}): ContentCheck[] {
  const posts = ws.socialPosts;
  const used = (ws.quotes ?? []).filter((q) => posts?.quoteIds.includes(q.id));
  const people = quotePeople(ws);
  const checks = checkText(text, postForbiddenTerms(ws, used), { maxChars: opts.maxChars, noEmoji: true });
  checks[0] = { ...checks[0], label: "Only guests who agreed are named" };
  const lost = used.filter((q) => !isUsable(q));
  checks.unshift({ label: "Permission recorded for every quote", ok: lost.length === 0, detail: lost.length ? `${lost.length} quote(s) lost permission: regenerate` : undefined });
  // A named guest must not sit next to an anonymous insight that came from them.
  const namedIds = new Set(used.filter((q) => q.kind === "Testimonial" && q.permission === "Named").map((q) => q.guestId));
  const traced = used.filter((q) => q.kind === "Insight" && q.guestId && namedIds.has(q.guestId));
  checks.push({
    label: "Table insights cannot be traced to a named guest",
    ok: traced.length === 0,
    detail: traced.length ? `${people.find((p) => p.id === traced[0].guestId)?.name ?? "A guest"} is named and also the source of an insight` : undefined,
  });
  return checks;
}

export function blocking(checks: ContentCheck[]) {
  return checks.some((c) => !c.ok && (c.label.startsWith("Permission") || c.label.startsWith("Only guests") || c.label.startsWith("Table insights")));
}

/* ---------------------------- Testimonial ask ---------------------------- */

export function testimonialAskTemplate(ws: Workspace): string {
  const d = ws.dinner;
  const when = d.date ? formatDate(d.date, "long").replace(/, \d{4}$/, "") : "the other night";
  return [
    "Subject: Thank you, and one small favour",
    "",
    "Hi [First name],",
    "",
    `Thank you again for joining us on ${when}. The evening was better for what you brought to the table.`,
    "",
    "Two quick questions, if you have a minute. A line or two is plenty:",
    "1. What, if anything, was most useful about the evening?",
    "2. Would you recommend it to a peer, and why?",
    "",
    "What was said at the table stays off the record. This is only about the evening itself. Please tell us how you would like to be credited, if at all:",
    "- With your name, title and firm",
    "- Anonymously, by role only (for example \"CFO, private equity firm\")",
    "- Not at all, just for us",
    "",
    "Nothing is published without your OK on the exact wording.",
    "",
    "With thanks,",
    "Pratham",
  ].join("\n");
}

export function personalizeAsk(template: string, name: string) {
  return stripDashes(template.replace(/\[First name\]/g, firstName(name)));
}
