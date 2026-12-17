// Auto-seating rules and "why here" reasons for a round table.
import type { Guest, LemonEdgeAttendee, Seat, Workspace } from "./types";
import { firstName } from "./utils";
import { roomRole } from "./scoring";

export const HOST = "host";
export const isLE = (occ: string | null | undefined) => !!occ && occ.startsWith("le-");

const THEMES: { label: string; re: RegExp }[] = [
  { label: "a faster quarter-end close", re: /close|quarter-end|days/i },
  { label: "LP reporting pressure", re: /\blps?\b|investor reporting|ilpa/i },
  { label: "evergreen and retail products", re: /evergreen|semi-liquid|retail|monthly nav/i },
  { label: "the fund administrator relationship", re: /administrator|fund admin|shadow/i },
  { label: "automation and AI", re: /\bai\b|automat/i },
  { label: "scaling a lean team", re: /hiring|team|headcount/i },
  { label: "a recent fund close", re: /closed fund|fundraise/i },
];

function themesOf(g: Guest): string[] {
  const text = `${g.signals.join(" ")} ${g.notes}`;
  return THEMES.filter((t) => t.re.test(text)).map((t) => t.label);
}

export function sharedTheme(a: Guest, b: Guest): string | undefined {
  const ta = themesOf(a);
  return themesOf(b).find((t) => ta.includes(t));
}

/** Evenly spread LemonEdge seats, never adjacent to each other or to the host where possible. */
export function lemonEdgePositions(n: number, count: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < count; k++) {
    let p = Math.round(((k + 1) * n) / (count + 1));
    p = Math.min(n - 1, Math.max(1, p));
    while (out.includes(p) && p < n - 1) p++;
    out.push(p);
  }
  return out;
}

export function seatedGuestPool(ws: Workspace): Guest[] {
  return ws.guests
    .filter((g) => g.status === "Accepted" || g.status === "Attended")
    .sort((a, b) => (b.score?.total ?? 0) - (a.score?.total ?? 0));
}

interface Ctx {
  n: number;
  byId: Map<string, Guest>;
  hostFirm: string;
}

function firmOf(occ: string | null, ctx: Ctx): string | null {
  if (!occ) return null;
  if (occ === HOST) return ctx.hostFirm.toLowerCase();
  if (isLE(occ)) return "lemonedge";
  return ctx.byId.get(occ)?.firm.toLowerCase() ?? null;
}

function isClientLike(occ: string | null, ctx: Ctx) {
  if (!occ) return false;
  if (occ === HOST) return true;
  const g = ctx.byId.get(occ);
  return !!g && roomRole(g) === "Client";
}

function penalty(arr: (string | null)[], ctx: Ctx): number {
  const { n, byId } = ctx;
  let p = 0;
  for (let i = 0; i < n; i++) {
    const a = arr[i];
    const b = arr[(i + 1) % n];
    if (!a || !b) continue;
    if (isLE(a) && isLE(b)) p += 100;
    const fa = firmOf(a, ctx);
    const fb = firmOf(b, ctx);
    if (fa && fb && fa === fb) p += 50;
    const ga = byId.get(a);
    const gb = byId.get(b);
    if (ga && gb && ga.firmType === gb.firmType) p += 3;
  }
  for (let i = 0; i < n; i++) {
    const g = arr[i] ? byId.get(arr[i]!) : undefined;
    if (!g) continue;
    const left = arr[(i - 1 + n) % n];
    const right = arr[(i + 1) % n];
    const role = roomRole(g);
    if (role === "Prospect") {
      const clients = [left, right].filter((o) => isClientLike(o, ctx));
      if (clients.length === 0) p += 12;
      for (const c of clients) {
        const cg = c ? byId.get(c) : undefined;
        if (cg && sharedTheme(g, cg)) p -= 3;
      }
    }
    if (role === "Magnet" && left !== HOST && right !== HOST) p += 10;
  }
  return p;
}

/**
 * Auto-seat: host at the head (position 0), LemonEdge spread out, magnets beside the host,
 * then a deterministic local search that puts every prospect next to a happy client,
 * alternates firm types and never seats two people from the same firm side by side.
 */
export function autoSeat(ws: Workspace): Seat[] {
  const n = Math.max(4, ws.dinner.seats);
  const le = ws.lemonEdgeTeam.slice(0, Math.max(0, n - 2));
  const lePos = lemonEdgePositions(n, le.length);
  const arr: (string | null)[] = Array(n).fill(null);
  arr[0] = HOST;
  lePos.forEach((p, i) => (arr[p] = le[i].id));

  const free = arr.map((o, i) => (o === null ? i : -1)).filter((i) => i >= 0);
  const pool = seatedGuestPool(ws).slice(0, free.length);
  const ctx: Ctx = { n, byId: new Map(ws.guests.map((g) => [g.id, g])), hostFirm: ws.dinner.hostFirm || "Host firm" };

  // Magnets go beside the host and stay there.
  const magnets = pool.filter((g) => roomRole(g) === "Magnet");
  const nearHost = [1, n - 1].filter((p) => free.includes(p));
  const fixedMagnets = magnets.slice(0, nearHost.length);
  fixedMagnets.forEach((m, i) => (arr[nearHost[i]] = m.id));
  const movable = free.filter((p) => !nearHost.slice(0, fixedMagnets.length).includes(p));
  const rest = pool.filter((g) => !fixedMagnets.includes(g));
  const clients = rest.filter((g) => roomRole(g) === "Client");
  const others = rest.filter((g) => roomRole(g) !== "Client");

  // Interleave prospects and clients as a starting point.
  const base: Guest[] = [];
  const a = [...clients];
  const b = [...others];
  while (a.length || b.length) {
    if (b.length) base.push(b.shift()!);
    if (a.length) base.push(a.shift()!);
  }

  // Deterministic restarts of a pairwise-swap local search; keep the best.
  let bestArr: (string | null)[] = [...arr];
  let bestScore = Infinity;
  for (let r = 0; r < Math.max(1, movable.length); r++) {
    const cand = [...arr];
    movable.forEach((p, i) => (cand[p] = base[(i + r) % movable.length]?.id ?? null));
    // Rotation can duplicate when base is shorter than movable seats; rebuild cleanly.
    const used = new Set<string>();
    movable.forEach((p) => {
      const id = cand[p];
      if (!id || used.has(id)) cand[p] = null;
      else used.add(id);
    });
    const leftovers = base.filter((g) => !used.has(g.id));
    movable.forEach((p) => {
      if (cand[p] === null && leftovers.length) cand[p] = leftovers.shift()!.id;
    });
    let score = penalty(cand, ctx);
    for (let iter = 0; iter < 100; iter++) {
      let improved = false;
      for (let x = 0; x < movable.length; x++) {
        for (let y = x + 1; y < movable.length; y++) {
          const i = movable[x];
          const j = movable[y];
          if (cand[i] === cand[j]) continue;
          [cand[i], cand[j]] = [cand[j], cand[i]];
          const p = penalty(cand, ctx);
          if (p < score) {
            score = p;
            improved = true;
          } else {
            [cand[i], cand[j]] = [cand[j], cand[i]];
          }
        }
      }
      if (!improved) break;
    }
    if (score < bestScore) {
      bestScore = score;
      bestArr = cand;
    }
  }
  for (let i = 0; i < n; i++) arr[i] = bestArr[i];
  return arr.map((occupant, position) => ({ position, occupant }));
}

export interface SeatPerson {
  id: string;
  name: string;
  title: string;
  firm: string;
  kind: "host" | "lemonedge" | "guest";
  role?: "Client" | "Prospect" | "Magnet";
}

export function seatPerson(occ: string | null, ws: Workspace): SeatPerson | null {
  if (!occ) return null;
  if (occ === HOST) {
    return { id: HOST, name: ws.dinner.hostName || "Host", title: ws.dinner.hostRole || "Host", firm: ws.dinner.hostFirm || "", kind: "host" };
  }
  if (isLE(occ)) {
    const le = ws.lemonEdgeTeam.find((l: LemonEdgeAttendee) => l.id === occ);
    return { id: occ, name: le?.name ?? "LemonEdge", title: le?.role ?? "LemonEdge", firm: "LemonEdge", kind: "lemonedge" };
  }
  const g = ws.guests.find((x) => x.id === occ);
  if (!g) return null;
  return { id: g.id, name: g.name, title: g.title, firm: g.firm, kind: "guest", role: roomRole(g) };
}

/** One-line "why here" for a seat, recomputed from its current neighbors. */
export function seatReason(ws: Workspace, seats: Seat[], position: number): { text: string; warning?: string } {
  const n = seats.length;
  const occ = seats[position]?.occupant ?? null;
  if (!occ) return { text: "Empty seat. Confirm another guest or move someone from the waitlist." };
  const left = seats[(position - 1 + n) % n]?.occupant ?? null;
  const right = seats[(position + 1) % n]?.occupant ?? null;
  const byId = new Map(ws.guests.map((g) => [g.id, g]));
  const ctx: Ctx = { n, byId, hostFirm: ws.dinner.hostFirm || "Host firm" };
  const name = (o: string | null) => {
    const p = seatPerson(o, ws);
    return p ? firstName(p.name) : "an empty seat";
  };

  const warnings: string[] = [];
  const myFirm = firmOf(occ, ctx);
  for (const nb of [left, right]) {
    if (nb && myFirm && firmOf(nb, ctx) === myFirm) {
      warnings.push(isLE(occ) && isLE(nb) ? `Two LemonEdge people side by side. Move ${name(nb)}.` : `Same firm as ${name(nb)}. Swap one of them.`);
    }
  }

  if (occ === HOST) {
    return {
      text: `Head of the table. Opens with a 5-minute story and steers the conversation, with ${name(left)} and ${name(right)} on either side.`,
      warning: warnings[0],
    };
  }
  if (isLE(occ)) {
    return {
      text: `LemonEdge seat, spread out so we listen more than we talk. Between ${name(left)} and ${name(right)}.`,
      warning: warnings[0],
    };
  }

  const g = byId.get(occ);
  if (!g) return { text: "Seat assigned." };
  const role = roomRole(g);
  const parts: string[] = [];

  if (role === "Magnet") {
    if (left === HOST || right === HOST) parts.push("Magnet beside the host, so the room's best-known voice anchors the conversation.");
    else warnings.push("Magnet is not beside the host. Move them to a seat next to the head of the table.");
  }
  if (role === "Prospect" || role === "Magnet") {
    const clientNbs = [left, right].filter((o) => isClientLike(o, ctx));
    if (clientNbs.length) {
      const c = clientNbs[0]!;
      const cg = byId.get(c);
      const theme = cg ? sharedTheme(g, cg) : undefined;
      const who = c === HOST ? `${name(c)}, the host,` : `${name(c)}, ${cg?.relationship === "Partner" ? "a trusted partner" : "a happy client"}`;
      parts.push(theme ? `Next to ${who} who has worked through ${theme}.` : `Next to ${who} who can talk peer to peer.`);
    } else if (role === "Prospect") {
      warnings.push("No happy client alongside. Swap so a client sits next to them.");
    }
  }
  if (role === "Client") {
    const prospectNbs = [left, right].filter((o) => {
      const x = o ? byId.get(o) : undefined;
      return x && roomRole(x) !== "Client";
    });
    if (prospectNbs.length) {
      const pg = byId.get(prospectNbs[0]!)!;
      const theme = sharedTheme(g, pg);
      const label = g.relationship === "Partner" ? "Trusted partner" : "Happy client";
      parts.push(theme ? `${label} beside ${name(pg.id)} to share how they handled ${theme}.` : `${label} beside ${name(pg.id)} to share their experience first-hand.`);
    } else {
      parts.push(`${g.relationship === "Partner" ? "Trusted partner" : "Happy client"}; no prospect alongside yet, so this seat could work harder.`);
    }
  }
  const nbGuests = [left, right].map((o) => (o ? byId.get(o) : undefined)).filter(Boolean) as Guest[];
  const sameType = nbGuests.filter((x) => x.firmType === g.firmType);
  if (nbGuests.length && sameType.length === 0) parts.push(`Different firm type from both neighbors (${g.firmType}), so the views mix.`);
  else if (sameType.length && parts.length < 1) parts.push(`Shares firm type with ${firstName(sameType[0].name)}; fine, but mixing types is better.`);

  return { text: parts.slice(0, 2).join(" "), warning: warnings[0] };
}

export function seatingIssues(ws: Workspace): number {
  return ws.seats.filter((s) => s.occupant && seatReason(ws, ws.seats, s.position).warning).length;
}

/** Make sure the seats array matches the dinner size and only holds people who are still valid. */
export function normalizeSeats(ws: Workspace): Seat[] {
  const n = Math.max(4, ws.dinner.seats);
  const valid = new Set<string>([HOST, ...ws.lemonEdgeTeam.map((l) => l.id), ...ws.guests.map((g) => g.id)]);
  const out: Seat[] = [];
  for (let i = 0; i < n; i++) {
    const occ = ws.seats[i]?.occupant ?? null;
    out.push({ position: i, occupant: occ && valid.has(occ) ? occ : null });
  }
  return out;
}
