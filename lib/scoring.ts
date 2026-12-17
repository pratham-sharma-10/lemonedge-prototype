// Transparent, rules-based guest scoring used in demo mode (and as the shape for AI scores).
import type { Dinner, Guest, GuestScore, MixRole, ScoreFactor } from "./types";
import { topicKeywords } from "./presets";

export const FACTOR_MAX = {
  seniority: 25,
  firmType: 15,
  aum: 15,
  signals: 20,
  topic: 15,
  relationship: 10,
} as const;

export const FACTOR_LABELS = {
  seniority: "Role seniority",
  firmType: "Firm type",
  aum: "AUM band",
  signals: "Signal strength",
  topic: "Topic relevance",
  relationship: "Relationship",
} as const;

export function seniorityPoints(title: string): number {
  const t = (title || "").toLowerCase();
  if (/(chief financial|\bcfo\b|chief operating|\bcoo\b|founding partner|managing partner|chief executive|\bceo\b)/.test(t)) return 25;
  if (/(partner|president|head of|global head|managing director)/.test(t)) return 19;
  if (/(director|vp|vice president|controller)/.test(t)) return 13;
  return 7;
}

function firmTypePoints(ft: string): number {
  switch (ft) {
    case "PE":
      return 15;
    case "Fund admin":
      return 12;
    case "Family office":
      return 8;
    case "VC":
      return 7;
    default:
      return 5;
  }
}

/** AUM band to points. Accepts "$25B+", "$10-25B", "$5-10B", "$1-5B", "<$1B", or free text. */
export function aumPoints(band: string): number {
  const b = (band || "").toLowerCase().replace(/[\s,]/g, "");
  if (b.startsWith("<")) return 5;
  if (/\d+m/.test(b) && !b.includes("b")) return 5;
  const nums = [...b.matchAll(/(\d+(?:\.\d+)?)/g)].map((m) => parseFloat(m[1]));
  if (!nums.length) return 6;
  const max = Math.max(...nums);
  const plus = b.includes("+");
  if (plus && max >= 25) return 15;
  if (max >= 25 || (plus && max >= 10)) return 13;
  if (max >= 10) return 12;
  if (max >= 5) return 9;
  if (max >= 1) return 7;
  return 5;
}

const STRONG_SIGNALS = [
  /closed fund/i,
  /new cfo|new coo|joined as|appointed/i,
  /hiring/i,
  /speaking|panel|keynote/i,
  /posted|wrote|published/i,
  /launching|launched|evergreen/i,
  /switch|replac|rfp|review(ing)? (its|their) admin/i,
  /audit/i,
  /board|association|council/i,
];

function signalPoints(signals: string[]): number {
  let pts = 0;
  for (const s of signals) {
    pts += STRONG_SIGNALS.some((r) => r.test(s)) ? 6 : 3;
  }
  return Math.min(FACTOR_MAX.signals, pts);
}

function topicPoints(g: Guest, dinner: Pick<Dinner, "topic" | "topicPresetId">): number {
  const kws = topicKeywords(dinner.topic, dinner.topicPresetId);
  const text = `${g.signals.join(" ")} ${g.notes} ${g.title}`.toLowerCase();
  const hits = kws.filter((k) => text.includes(k.toLowerCase())).length;
  if (hits >= 3) return 15;
  if (hits === 2) return 12;
  if (hits === 1) return 8;
  return 3;
}

function relationshipPoints(r: string): number {
  if (r === "Client") return 10;
  if (r === "Partner") return 8;
  return 7;
}

export function rulesBreakdown(g: Guest, dinner: Pick<Dinner, "topic" | "topicPresetId">): ScoreFactor[] {
  return [
    { label: FACTOR_LABELS.seniority, points: seniorityPoints(g.title), max: FACTOR_MAX.seniority },
    { label: FACTOR_LABELS.firmType, points: firmTypePoints(g.firmType), max: FACTOR_MAX.firmType },
    { label: FACTOR_LABELS.aum, points: aumPoints(g.aumBand), max: FACTOR_MAX.aum },
    { label: FACTOR_LABELS.signals, points: signalPoints(g.signals), max: FACTOR_MAX.signals },
    { label: FACTOR_LABELS.topic, points: topicPoints(g, dinner), max: FACTOR_MAX.topic },
    { label: FACTOR_LABELS.relationship, points: relationshipPoints(g.relationship), max: FACTOR_MAX.relationship },
  ];
}

function strongestSignal(g: Guest): string | undefined {
  return g.signals.find((s) => STRONG_SIGNALS.some((r) => r.test(s))) ?? g.signals[0];
}

export function whyInvite(g: Guest, breakdown: ScoreFactor[]): string {
  const sig = strongestSignal(g);
  const topicFactor = breakdown.find((f) => f.label === FACTOR_LABELS.topic);
  const onTopic = (topicFactor?.points ?? 0) >= 12;
  const lowerSig = sig ? sig.charAt(0).toLowerCase() + sig.slice(1) : "";
  if (g.relationship === "Client") {
    const solved = g.signals.find((s) => /^(cut|moved|automated|consolidated|launched|rolled|replaced|reduced|shortened)/i.test(s.trim()));
    return solved
      ? `Happy customer who has done it: ${solved.charAt(0).toLowerCase() + solved.slice(1)}.`
      : "Happy customer and a credible peer voice for the room.";
  }
  if (g.relationship === "Partner") {
    return sig
      ? `Trusted partner with a peer's view of the problem; ${lowerSig}.`
      : "Trusted partner who brings an administrator's view of the problem.";
  }
  if (sig) {
    return `${onTopic ? "Living this topic right now" : "Timely reason to meet"}: ${lowerSig}.`;
  }
  return "Senior finance leader in our target segment with no current relationship.";
}

export function rulesScore(g: Guest, dinner: Pick<Dinner, "topic" | "topicPresetId">): GuestScore {
  const breakdown = rulesBreakdown(g, dinner);
  const total = Math.min(100, breakdown.reduce((a, f) => a + f.points, 0));
  return { total, breakdown, why: whyInvite(g, breakdown), source: "template" };
}

/** How much this person makes others say yes: seniority, scale and visibility. */
export function magnetProfile(g: Guest): number {
  let p = seniorityPoints(g.title) + aumPoints(g.aumBand);
  const text = `${g.signals.join(" ")} ${g.notes}`.toLowerCase();
  if (/(speaking|keynote|panel)/.test(text)) p += 6;
  if (/(board|association|council|well known|widely respected|industry voice)/.test(text)) p += 8;
  if (/(founding partner|managing partner)/.test(g.title.toLowerCase())) p += 4;
  return p;
}

export interface MixTargets {
  guests: number; // finance leaders at the table, host included
  guestSeats: number; // guest seats to fill, host excluded
  inviteTarget: number;
  clients: number;
  magnets: number;
  prospects: number;
  seatClients: string;
  seatProspects: string;
  seatMagnets: string;
}

/**
 * Targets for the room, from the seat count. About 1.75 invites per seat covers late
 * declines. In the room: 2 or 3 customer advocates (host included), 2 magnets, the rest prospects.
 */
export function mixTargets(seats: number, lemonEdgeCount: number): MixTargets {
  const guests = Math.max(2, seats - lemonEdgeCount);
  const guestSeats = guests - 1;
  const inviteTarget = Math.max(guestSeats, Math.round(guests * 1.75));
  const seatAdvocates = guests >= 10 ? 3 : 2;
  const seatMagnets = guests >= 8 ? 2 : 1;
  const seatProspects = Math.max(0, guests - seatAdvocates - seatMagnets);
  const clients = seatAdvocates; // invite one spare advocate; the host is already confirmed
  const magnets = seatMagnets + 1;
  const prospects = Math.max(0, inviteTarget - magnets - clients);
  return {
    guests,
    guestSeats,
    inviteTarget,
    clients,
    magnets,
    prospects,
    seatClients: `${seatAdvocates} customer advocates (the host counts as one)`,
    seatProspects: `${seatProspects} prospects`,
    seatMagnets: `${seatMagnets} magnet${seatMagnets === 1 ? "" : "s"}`,
  };
}

/**
 * Marks the recommended mix: top clients/partners, highest-profile magnets, then best prospects.
 * Returns a map of guestId -> { mixRole, recommended }.
 */
export function recommendMix(
  guests: Guest[],
  seats: number,
  lemonEdgeCount: number,
): Record<string, { mixRole: MixRole; recommended: boolean }> {
  const t = mixTargets(seats, lemonEdgeCount);
  const score = (g: Guest) => g.score?.total ?? 0;
  const out: Record<string, { mixRole: MixRole; recommended: boolean }> = {};

  const peers = guests.filter((g) => g.relationship !== "Prospect");
  const prospects = guests.filter((g) => g.relationship === "Prospect");

  // Magnets: the highest-profile non-clients with a strong profile.
  const magnetPool = [...prospects, ...peers.filter((g) => g.relationship === "Partner")]
    .filter((g) => magnetProfile(g) >= 44)
    .sort((a, b) => magnetProfile(b) - magnetProfile(a) || score(b) - score(a));
  const magnets = magnetPool.slice(0, t.magnets);
  const magnetIds = new Set(magnets.map((g) => g.id));

  const clientList = peers
    .filter((g) => !magnetIds.has(g.id))
    .sort((a, b) => score(b) - score(a));
  const prospectList = prospects
    .filter((g) => !magnetIds.has(g.id))
    .sort((a, b) => score(b) - score(a));

  magnets.forEach((g) => (out[g.id] = { mixRole: "Magnet", recommended: true }));
  clientList.forEach((g, i) => (out[g.id] = { mixRole: "Client", recommended: i < t.clients }));
  const prospectSlots = t.inviteTarget - magnets.length - Math.min(t.clients, clientList.length);
  prospectList.forEach((g, i) => (out[g.id] = { mixRole: "Prospect", recommended: i < prospectSlots }));
  return out;
}

/** Role in the room for seating/reasons: magnet flag wins, then relationship. */
export function roomRole(g: Guest): MixRole {
  if (g.mixRole === "Magnet") return "Magnet";
  return g.relationship === "Prospect" ? "Prospect" : "Client";
}
