// Version 2: the all-in budget, the team, memorable moments, photo consent, the customer
// roster and the follow-up timeline. Every firm and person here is fictional sample data.
import type { BudgetLine, Dinner, Guest, Workspace } from "./types";
import { addDays } from "./utils";

/* --------------------------------- Costs --------------------------------- */

export interface DinnerCosts {
  taxRate: number; // NYC sales tax on food and drink
  tipRate: number; // gratuity on food and drink
  photographer: number;
  print: number; // place cards, menus, the "what the table said" card
  other: number;
}

export const DEFAULT_COSTS: DinnerCosts = { taxRate: 0.08875, tipRate: 0.2, photographer: 500, print: 54, other: 0 };

export function costsOf(d: Pick<Dinner, "costs">): DinnerCosts {
  return { ...DEFAULT_COSTS, ...(d.costs ?? {}) };
}

/** What a venue really costs: minimum spend plus tax and tip, plus the fixed extras. */
export function allInCost(minSpend: number, c: DinnerCosts = DEFAULT_COSTS) {
  return Math.round(minSpend * (1 + c.taxRate + c.tipRate) + c.photographer + c.print + c.other);
}

export interface BudgetPlan {
  food: number;
  tax: number;
  tip: number;
  lines: BudgetLine[];
  total: number;
  perSeat: number;
  perGuest: number;
  seats: number;
  guests: number;
}

/**
 * Works backwards from the all-in budget: fixed costs first, then the largest food and
 * wine spend that still fits once tax and tip are added on top.
 */
export function budgetPlan(d: Dinner, lemonEdgeCount: number): BudgetPlan {
  const c = costsOf(d);
  const fixed = c.photographer + c.print + c.other;
  const food = Math.max(0, Math.round((d.budget - fixed) / (1 + c.taxRate + c.tipRate)));
  const tax = Math.round(food * c.taxRate);
  const tip = Math.round(food * c.tipRate);
  const lines: BudgetLine[] = [
    { id: "b-food", label: "Food and wine (venue minimum spend sits inside this)", amount: food },
    { id: "b-tax", label: `NYC sales tax (${(c.taxRate * 100).toFixed(3).replace(/0+$/, "")}%)`, amount: tax },
    { id: "b-tip", label: `Gratuity (${Math.round(c.tipRate * 100)}%)`, amount: tip },
    { id: "b-photo", label: "Photographer (2 hours, consented shots only)", amount: c.photographer },
    { id: "b-print", label: "Place cards, menus and the leave-behind card", amount: c.print },
  ];
  if (c.other) lines.push({ id: "b-other", label: "Other", amount: c.other });
  const total = lines.reduce((a, b) => a + b.amount, 0);
  const seats = d.seats || 1;
  const guests = Math.max(1, d.seats - lemonEdgeCount);
  return { food, tax, tip, lines, total, perSeat: total / seats, perGuest: total / guests, seats, guests };
}

/** Keep the stored budget lines in step with the inputs (used by metrics and exports). */
export function syncBudget(w: Workspace) {
  w.budgetLines = budgetPlan(w.dinner, w.lemonEdgeTeam.length).lines;
}

/** Guests at the table, host included, LemonEdge excluded. */
export function guestCount(ws: Pick<Workspace, "dinner" | "lemonEdgeTeam">) {
  return Math.max(1, ws.dinner.seats - ws.lemonEdgeTeam.length);
}

/* -------------------------------- Targets -------------------------------- */

export interface DinnerTargets {
  meetings: number;
  opportunities: number;
  coHosts: number;
  quotes: number;
}

export const DEFAULT_TARGETS: DinnerTargets = { meetings: 4, opportunities: 2, coHosts: 1, quotes: 3 };

export function targetsOf(d: Pick<Dinner, "targets">): DinnerTargets {
  return { ...DEFAULT_TARGETS, ...(d.targets ?? {}) };
}

/* ------------------------------ Internal team ----------------------------- */

export interface TeamRole {
  id: string;
  team: string;
  owner: string;
  does: string;
  daysBefore: number; // due this many days before the dinner (negative = after)
  done: boolean;
}

export function defaultTeam(): TeamRole[] {
  return [
    { id: "t-mkt", team: "Marketing (owner)", owner: "Pratham Sharma", does: "Owns the plan, venue, budget, invites, run of show, photo and content. One person accountable.", daysBefore: 42, done: true },
    { id: "t-sales", team: "North America Sales", owner: "Jordan Ellery (sample)", does: "Names target accounts, finds a warm path to each prospect, owns every follow-up meeting.", daysBefore: 38, done: true },
    { id: "t-cs", team: "Customer Success", owner: "Customer Success lead (sample)", does: "Picks 2 or 3 healthy customer advocates and the host; checks nothing is open on their account.", daysBefore: 38, done: true },
    { id: "t-exec", team: "Executive sponsor", owner: "CEO or CRO (sample)", does: "Signs the invitations, gives the 2-minute welcome, sends the T+1 thank-you.", daysBefore: 35, done: true },
    { id: "t-fin", team: "Finance", owner: "Finance partner (sample)", does: "Raises the PO and deposit, checks the spend against the gift and hospitality policy.", daysBefore: 30, done: true },
    { id: "t-prod", team: "Product expert", owner: "Head of Product (sample)", does: "Sits at the table to answer the hard questions. No demo, no slides.", daysBefore: 7, done: true },
  ];
}

/* ---------------------------- Memorable moments --------------------------- */

export interface Moment {
  title: string;
  detail: string;
}

export const MEMORABLE_MOMENTS: Moment[] = [
  { title: "Invited by a peer, not a vendor", detail: "The invitation comes from the host CFO and the executive sponsor, with the topic and two confirmed names." },
  { title: "Their own question on the place card", detail: "At RSVP each guest sends one question they want the room to answer. It is printed on their place card." },
  { title: "The one-number opener", detail: "Everyone writes how many days their last quarter-end close took. The host reads the range out, unnamed. Instant conversation." },
  { title: "A host story, then three questions", detail: "Five minutes from a customer CFO who has done it, then the room talks. Off the record, Chatham House Rule." },
  { title: "\"What the table said\" by 9am next day", detail: "A one-page, unnamed summary of the evening's best ideas, with a consented photo. Something worth forwarding." },
];

export const PHOTO_SHOT_LIST = [
  "Room set before arrivals: table, place cards, menus (no people)",
  "Details: wine, menu, the one-number cards (no names visible)",
  "Host speaking (host has agreed in writing)",
  "Small groups during drinks, only guests who said yes at RSVP",
  "One optional group photo at the end; anyone can step out",
];

export const PHOTO_RULES = [
  "Ask at RSVP: yes, room only, or no photos.",
  "A small dot on the place card tells the photographer who said no.",
  "No faces or firm names in public posts without written permission.",
  "Guests get their photos first, the next morning.",
];

export const RISKS = [
  { risk: "Late declines leave empty seats", plan: "Invite about 1.75x the seats and keep a waitlist of 5 ready to call 7 days out." },
  { risk: "Private equity gift and hospitality limits", plan: "Keep it a working dinner, about $357 a head all in, no gifts. Finance checks the policy." },
  { risk: "A guest says no to photos", plan: "Room and detail shots only for that seat. Content still works without faces." },
  { risk: "Venue minimum spend creeps up", plan: "Rank on all-in cost (tax, tip, photographer included), not the headline minimum." },
  { risk: "It turns into a sales pitch", plan: "2-minute welcome, no slides, sales listens. Follow-ups offer peers and benchmarks, not demos." },
];

/* ---------------------------- Customer roster ----------------------------- */

export type Region = "North America" | "Europe" | "Asia Pacific";
export type Health = "Healthy" | "Watch" | "At risk";

export interface Customer {
  firm: string;
  segment: "Private equity" | "Private credit" | "Fund administrator" | "Family office";
  region: Region;
  city: string;
  health: Health;
  lastAdvocate?: string; // last time they hosted or spoke for us
  contact?: string; // fictional sample contact
}

/** 27 fictional customers, 19 of them in North America (about 70%). */
export const CUSTOMER_ROSTER: Customer[] = [
  { firm: "Harborline Capital", segment: "Private equity", region: "North America", city: "New York", health: "Healthy", contact: "Eleanor Whitcombe, CFO (host)" },
  { firm: "Calder Ridge Capital", segment: "Private equity", region: "North America", city: "New York", health: "Healthy", contact: "Priya Raman, CFO" },
  { firm: "Saltmarsh Capital", segment: "Private equity", region: "North America", city: "New York", health: "Healthy", contact: "James Whitaker, CFO" },
  { firm: "Lantern Hill Equity", segment: "Private equity", region: "North America", city: "Boston", health: "Healthy", contact: "Marta Lindqvist, Head of Fund Finance" },
  { firm: "Bramblewood Partners", segment: "Private equity", region: "North America", city: "New York", health: "Healthy", lastAdvocate: "Last quarter", contact: "Daniel Okafor, COO" },
  { firm: "Oakfen Equity", segment: "Private equity", region: "North America", city: "New York", health: "Watch", contact: "Grace Liu, Fund Controller" },
  { firm: "Ridgeway Point Capital", segment: "Private equity", region: "North America", city: "Chicago", health: "Healthy" },
  { firm: "Falconer Street Partners", segment: "Private equity", region: "North America", city: "New York", health: "At risk" },
  { firm: "Northfield Credit", segment: "Private credit", region: "North America", city: "New York", health: "Healthy", lastAdvocate: "Last quarter" },
  { firm: "Juniper Lane Capital", segment: "Private equity", region: "North America", city: "Greenwich", health: "Healthy" },
  { firm: "Copper Mill Equity", segment: "Private equity", region: "North America", city: "Dallas", health: "Healthy" },
  { firm: "Stonecrest Partners", segment: "Private equity", region: "North America", city: "San Francisco", health: "Watch" },
  { firm: "Halyard Fund Administration", segment: "Fund administrator", region: "North America", city: "New York", health: "Healthy" },
  { firm: "Bellwether Fund Services", segment: "Fund administrator", region: "North America", city: "New York", health: "Healthy" },
  { firm: "Westmere Family Office", segment: "Family office", region: "North America", city: "New York", health: "Healthy" },
  { firm: "Granary Row Capital", segment: "Private equity", region: "North America", city: "Toronto", health: "Healthy" },
  { firm: "Pike & Lowell Partners", segment: "Private equity", region: "North America", city: "New York", health: "Healthy", lastAdvocate: "Last month" },
  { firm: "Elmstead Credit Partners", segment: "Private credit", region: "North America", city: "Boston", health: "Watch" },
  { firm: "Sable Bay Equity", segment: "Private equity", region: "North America", city: "Miami", health: "Healthy" },
  { firm: "Kingsmere Capital", segment: "Private equity", region: "Europe", city: "London", health: "Healthy" },
  { firm: "Altmoor Partners", segment: "Private equity", region: "Europe", city: "London", health: "Healthy" },
  { firm: "Vantel Equity", segment: "Private equity", region: "Europe", city: "Amsterdam", health: "Watch" },
  { firm: "Rhône Valley Credit", segment: "Private credit", region: "Europe", city: "Paris", health: "Healthy" },
  { firm: "Thistle Gate Capital", segment: "Private equity", region: "Europe", city: "Edinburgh", health: "Healthy" },
  { firm: "Cobalt Harbour Partners", segment: "Private equity", region: "Asia Pacific", city: "Singapore", health: "Healthy" },
  { firm: "Kowhai Capital", segment: "Private equity", region: "Asia Pacific", city: "Sydney", health: "Healthy" },
  { firm: "Lumen Strait Equity", segment: "Private equity", region: "Asia Pacific", city: "Hong Kong", health: "Watch" },
];

const NEAR_NYC = ["new york", "greenwich", "boston", "stamford", "jersey city"];

/** Advocate candidates: private equity, near New York, healthy, not used recently. */
export function advocateCandidates(): Customer[] {
  return CUSTOMER_ROSTER.filter(
    (c) => c.region === "North America" && (c.segment === "Private equity" || c.segment === "Private credit") && c.health === "Healthy" && !c.lastAdvocate && NEAR_NYC.includes(c.city.toLowerCase()),
  );
}

/* --------------------------- Follow-up timeline --------------------------- */

export type Heat = "Hot" | "Warm" | "Cold";

export interface TimelineStep {
  when: string;
  date: string;
  owner: string;
  what: string;
}

export function followUpTimeline(dinnerDate: string): TimelineStep[] {
  return [
    { when: "T+1", date: addDays(dinnerDate, 1), owner: "Executive sponsor", what: "Thank-you to every guest with \"What the table said\" and their consented photo." },
    { when: "T+2 to 3", date: addDays(dinnerDate, 3), owner: "Sales, per segment", what: "One personal note per guest, based on their debrief segment (below). Never a demo." },
    { when: "T+7", date: addDays(dinnerDate, 7), owner: "Marketing", what: "LinkedIn posts: room and detail photos, unnamed insights, named quotes only with written permission." },
    { when: "T+14", date: addDays(dinnerDate, 14), owner: "Marketing", what: "Short insights report on the topic, sent to guests first, then used as gated content." },
    { when: "T+30", date: addDays(dinnerDate, 30), owner: "Marketing and Sales", what: "Results review against targets; next dinner's invite list, with each guest asked to bring a peer." },
  ];
}

export interface Segment {
  key: string;
  label: string;
  action: string;
}

/** What happens next for one guest, from their relationship, role and debrief heat. */
export function segmentFor(g: Guest): Segment {
  if (g.status === "Declined" || g.status === "Invited" || g.status === "Waitlist") {
    return { key: "noshow", label: "Didn't attend", action: "Send the recap and the insights report, and offer a seat at the next dinner." };
  }
  if (g.relationship === "Client") return { key: "customer", label: "Customer", action: "Thank them, and ask for a one-line quote about the evening, used only with written permission." };
  if (g.mixRole === "Magnet") return { key: "magnet", label: "Magnet", action: "Invite them to co-host the next dinner and suggest two peers." };
  if (g.relationship === "Partner") return { key: "partner", label: "Partner", action: "Swap notes and agree one joint introduction." };
  const heat = g.heat ?? "Warm";
  if (heat === "Hot") return { key: "hot", label: "Hot prospect", action: "Offer a 20-minute working session with a peer customer, booked by Sales within 3 days." };
  if (heat === "Warm") return { key: "warm", label: "Warm prospect", action: "Send a close-time benchmark and a named seat at the next dinner." };
  return { key: "cold", label: "Cold prospect", action: "Send the insights report only. Revisit next quarter." };
}

export function mailtoHref(subject: string, body: string) {
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
