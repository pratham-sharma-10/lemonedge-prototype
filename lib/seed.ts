// Seed data. Every person, firm and venue here is fictional sample data.
import type {
  AppState,
  ApprovalStatus,
  BudgetLine,
  ChecklistItem,
  Dinner,
  Guest,
  GuestStatus,
  LemonEdgeAttendee,
  RunOfShowItem,
  Venue,
  Workspace,
} from "./types";
import { recommendMix, rulesScore } from "./scoring";
import { autoSeat } from "./seating";
import { fallbackFollowUps, fallbackGuestBriefs, fallbackInviteDrafts, fallbackRankVenues, fallbackSharpen } from "./fallbacks";
import { addDays } from "./utils";
import { toDinnerLite, toGuestLite } from "./lite";

export const STORAGE_KEY = "close-table:v1";
export const STATE_VERSION = 4;

const approvedAt = (iso: string): ApprovalStatus => ({ state: "approved", approvedAt: iso, approvedBy: "Pratham" });

export const SAMPLE_VENUES: Venue[] = [
  { id: "v-larkspur", name: "The Larkspur Room", type: "Restaurant private room", neighborhood: "Midtown East", capacity: 16, minSpend: 6000, noise: "Quiet", priceBand: "$$$$", wine: "Strong", notes: "", verified: false },
  { id: "v-aldine", name: "The Aldine Hotel, Library Room", type: "Hotel private dining", neighborhood: "Midtown West", capacity: 18, minSpend: 6000, noise: "Quiet", priceBand: "$$$", wine: "Good", notes: "", verified: false },
  { id: "v-hollis", name: "Hollis & Vane Club", type: "Members' club", neighborhood: "Flatiron", capacity: 14, minSpend: 7800, noise: "Quiet", priceBand: "$$$$", wine: "Strong", notes: "", verified: false },
  { id: "v-meridian", name: "Meridian Yard Kitchen", type: "Restaurant private room", neighborhood: "Hudson Yards", capacity: 24, minSpend: 5500, noise: "Moderate", priceBand: "$$$", wine: "Good", notes: "", verified: false },
  { id: "v-copperfig", name: "Copper Fig", type: "Restaurant private room", neighborhood: "West Village", capacity: 12, minSpend: 4200, noise: "Lively", priceBand: "$$", wine: "Basic", notes: "", verified: false },
  { id: "v-thornbury", name: "Thornbury House", type: "Members' club", neighborhood: "Upper East Side", capacity: 30, minSpend: 9500, noise: "Moderate", priceBand: "$$$$", wine: "Strong", notes: "", verified: false },
];

type SeedGuest = Omit<Guest, "status" | "engagedWithPost" | "meetingBooked" | "pipeline">;

export const SAMPLE_GUESTS: SeedGuest[] = [
  // Clients (5)
  { id: "g-priya", name: "Priya Raman", title: "Chief Financial Officer", firm: "Calder Ridge Capital", firmType: "PE", aumBand: "$5-10B", relationship: "Client", city: "New York", signals: ["Cut quarter-end close from 22 to 9 business days", "Moved LP reporting off spreadsheets"], notes: "Client for two years. Happy to act as a reference." },
  { id: "g-daniel", name: "Daniel Okafor", title: "Chief Operating Officer", firm: "Bramblewood Partners", firmType: "PE", aumBand: "$1-5B", relationship: "Client", city: "New York", signals: ["Launched an evergreen vehicle last year", "Speaking at a private markets ops conference"], notes: "Runs a monthly NAV process on our platform." },
  { id: "g-marta", name: "Marta Lindqvist", title: "Head of Fund Accounting", firm: "Lantern Hill Equity", firmType: "PE", aumBand: "$1-5B", relationship: "Client", city: "Boston", signals: ["Automated capital call and distribution notices", "Hiring 2 fund accountants"], notes: "Very detailed; loves process conversations." },
  { id: "g-james", name: "James Whitaker", title: "Chief Financial Officer", firm: "Saltmarsh Capital", firmType: "PE", aumBand: "$10-25B", relationship: "Client", city: "New York", signals: ["Consolidated three fund administrators into one", "Posted about LP reporting on LinkedIn"], notes: "Strong views on administrator oversight." },
  { id: "g-grace", name: "Grace Liu", title: "Fund Controller", firm: "Oakfen Equity", firmType: "PE", aumBand: "<$1B", relationship: "Client", city: "New York", signals: ["Closed Fund II in Q1"], notes: "" },
  // Partners (3)
  { id: "g-tomasz", name: "Tomasz Wierzbicki", title: "Managing Director", firm: "Halyard Fund Administration", firmType: "Fund admin", aumBand: "$25B+", relationship: "Partner", city: "New York", signals: ["Speaking at a private markets ops conference", "Sits on a fund administration industry association board"], notes: "Implementation partner. Well known across the GP community." },
  { id: "g-hannah", name: "Hannah Brooks", title: "Head of Client Service", firm: "Bellwether Fund Services", firmType: "Fund admin", aumBand: "$10-25B", relationship: "Partner", city: "New York", signals: ["Rolling out a new client data portal"], notes: "" },
  { id: "g-rafael", name: "Rafael Costa", title: "Partner", firm: "Quarry Lane Fund Services", firmType: "Fund admin", aumBand: "$5-10B", relationship: "Partner", city: "Stamford", signals: ["Works with more than 40 GPs on outsourced fund accounting"], notes: "" },
  // Prospects (16)
  { id: "g-marcus", name: "Marcus Hale", title: "Chief Financial Officer", firm: "Northgate Partners", firmType: "PE", aumBand: "$10-25B", relationship: "Prospect", city: "New York", signals: ["Closed Fund IV ($2.1B) in Q1", "Posted about quarter-end close on LinkedIn"], notes: "Team stretched after the fund close." },
  { id: "g-sofia", name: "Sofia Marchetti", title: "Founding Partner", firm: "Kestrel Point Partners", firmType: "PE", aumBand: "$25B+", relationship: "Prospect", city: "New York", signals: ["Speaking at a private markets ops conference", "Sits on an industry association board"], notes: "Widely respected industry voice. Others will say yes if she does." },
  { id: "g-robert", name: "Robert Ashdown", title: "Managing Partner", firm: "Ironbark Partners", firmType: "PE", aumBand: "$25B+", relationship: "Prospect", city: "Greenwich", signals: ["Launching an evergreen vehicle", "Keynote at a private wealth forum"], notes: "Widely respected; rarely accepts vendor invitations." },
  { id: "g-aisha", name: "Aisha Patel", title: "Chief Financial Officer", firm: "Meridian Crest Capital", firmType: "PE", aumBand: "$5-10B", relationship: "Prospect", city: "New York", signals: ["New CFO in last 6 months", "Hiring 2 fund accountants"], notes: "Inherited a spreadsheet-heavy close." },
  { id: "g-ben", name: "Ben Carver", title: "Chief Operating Officer", firm: "Starling Gate Partners", firmType: "PE", aumBand: "$1-5B", relationship: "Prospect", city: "New York", signals: ["Reviewing its fund administrator", "Said at a conference their close takes 25+ business days"], notes: "" },
  { id: "g-natalie", name: "Natalie Ford", title: "Chief Financial Officer", firm: "Wrenfield Family Office", firmType: "Family office", aumBand: "$1-5B", relationship: "Prospect", city: "New York", signals: ["Posted about LP reporting on LinkedIn"], notes: "" },
  { id: "g-kenji", name: "Kenji Mori", title: "Head of Fund Accounting", firm: "Granite Bay Partners", firmType: "PE", aumBand: "$5-10B", relationship: "Prospect", city: "New York", signals: ["Hiring 2 fund accountants", "Moving the close off legacy spreadsheets"], notes: "Curious about AI controls." },
  { id: "g-olivia", name: "Olivia Grant", title: "Chief Financial Officer", firm: "Tidewater Growth", firmType: "VC", aumBand: "$1-5B", relationship: "Prospect", city: "New York", signals: ["Closed Fund III in Q4"], notes: "" },
  { id: "g-samuel", name: "Samuel Reyes", title: "Chief Financial Officer", firm: "Copperleaf Equity", firmType: "PE", aumBand: "$5-10B", relationship: "Prospect", city: "New York", signals: ["Launching an evergreen vehicle", "New COO in last 6 months"], notes: "" },
  { id: "g-elena", name: "Elena Petrova", title: "Chief Operating Officer", firm: "Fernhill Capital", firmType: "PE", aumBand: "$10-25B", relationship: "Prospect", city: "New York", signals: ["Speaking at a private markets ops conference on AI in fund operations"], notes: "" },
  { id: "g-david", name: "David Lindgren", title: "Fund Controller", firm: "Westbrook Hollow Capital", firmType: "PE", aumBand: "<$1B", relationship: "Prospect", city: "Jersey City", signals: ["Posted about quarter-end close on LinkedIn"], notes: "" },
  { id: "g-chloe", name: "Chloe Bennett", title: "Chief Financial Officer", firm: "Pinecrest Family Office", firmType: "Family office", aumBand: "<$1B", relationship: "Prospect", city: "New York", signals: ["Exploring co-investment reporting"], notes: "" },
  { id: "g-arjun", name: "Arjun Mehta", title: "Head of Finance", firm: "Redfern Credit Partners", firmType: "PE", aumBand: "$1-5B", relationship: "Prospect", city: "New York", signals: ["Closed Fund II ($900M) in Q2", "Hiring 2 fund accountants"], notes: "Private credit; loan-level data is the pain." },
  { id: "g-laura", name: "Laura Kim", title: "Chief Financial Officer", firm: "Summit Arch Partners", firmType: "PE", aumBand: "$10-25B", relationship: "Prospect", city: "New York", signals: ["New CFO in last 6 months", "Posted about LP reporting on LinkedIn"], notes: "" },
  { id: "g-thomas", name: "Thomas Avery", title: "Chief Operating Officer", firm: "Ashcombe Capital", firmType: "PE", aumBand: "$5-10B", relationship: "Prospect", city: "New York", signals: ["Reviewing its fund administrator"], notes: "" },
  { id: "g-isabel", name: "Isabel Moreno", title: "VP Finance", firm: "Larchmont Seed", firmType: "VC", aumBand: "<$1B", relationship: "Prospect", city: "New York", signals: ["Joined from an audit practice"], notes: "" },
];

const SAMPLE_STATUS: Record<string, GuestStatus> = {
  "g-priya": "Attended",
  "g-james": "Attended",
  "g-sofia": "Attended",
  "g-marcus": "Attended",
  "g-aisha": "Attended",
  "g-ben": "Attended",
  "g-kenji": "Attended",
  "g-elena": "Attended",
  "g-marta": "Attended",
  "g-laura": "Declined", // accepted, then cancelled the week before
  "g-daniel": "Declined",
  "g-robert": "Declined",
  "g-natalie": "Declined",
  "g-olivia": "Declined",
  "g-thomas": "Declined",
  "g-tomasz": "Declined",
  "g-samuel": "Waitlist",
  "g-arjun": "Waitlist",
  "g-hannah": "Waitlist",
  "g-david": "Invited",
  "g-grace": "Invited",
  "g-rafael": "Shortlisted",
  "g-chloe": "Shortlisted",
  "g-isabel": "Shortlisted",
};

const SAMPLE_RESULTS: Record<string, { meeting?: boolean; pipeline?: number; engaged?: boolean }> = {
  "g-marcus": { meeting: true, pipeline: 240000 },
  "g-aisha": { meeting: true, pipeline: 180000 },
  "g-ben": { meeting: true, pipeline: 150000 },
  "g-kenji": { meeting: true, pipeline: 120000 },
  "g-natalie": { engaged: true },
  "g-thomas": { engaged: true },
  "g-chloe": { engaged: true },
};

export const SAMPLE_NOTES = `Themes
- The close is a data problem, not an accounting problem: most at the table still take 15 to 25 business days to close a quarter, and almost all of that time is spent waiting on portfolio company and administrator data, then reconciling it by hand.
- Spreadsheets are a key-person risk: several CFOs said the hours bother them less than the fact that only one or two people understand the workbooks behind LP reporting.
- LPs want more, faster, for less: LPs are asking for look-through data and fee detail on shorter timelines, while GPs push back hard on the cost of the finance function.
- AI is welcome, but not near the audit trail yet: real interest in AI for first-pass reconciliations and commentary drafts, but nobody wants it touching numbers an auditor signs off without a human review step.

Who said what (my memory, not quotes)
- Priya (Calder Ridge, client): went from 22 to 9 business days in two years; said the turning point was agreeing data cut-off dates with portfolio companies, not new software.
- Marcus (Northgate): since the fund close, his team is buried in LP data requests; asked Priya how she handles look-through reporting.
- Aisha (Meridian Crest): new in seat, inherited 40+ linked spreadsheets; wants to fix the close before hiring more people.
- Ben (Starling Gate): frustrated with their administrator's turnaround times; considering bringing some work back in-house.
- Kenji (Granite Bay): asked the most questions about AI and audit controls; skeptical but curious.
- Elena (Fernhill): speaking at an ops conference next month on AI in fund operations; wants peer examples.
- Marta (Lantern Hill, client): automated capital call and distribution notices last year; said the hardest part was agreeing one data format with the administrator.
- James (Saltmarsh, client): explained consolidating three administrators into one; strong voice on administrator oversight.
- Sofia (Kestrel Point): set the tone early; said the best finance teams decide what not to report.

Follow-up threads
- Marcus: wants an intro to Priya on look-through LP reporting.
- Aisha: interested in how others sequenced the close fix against hiring.
- Ben: would value a peer call with James on administrator oversight.
- Kenji: asked for anything written on AI controls in fund accounting.
- Elena: wants anonymized examples for her talk.`;

/** Fictional thank-you replies and one feedback form, pasted into "Quotes & posts". */
export const SAMPLE_REPLIES = `From: Priya Raman
Thank you again for Thursday, and for seating me next to Marcus. "The most useful two hours I have spent with peers this year, mostly because nobody was trying to sell me anything." Happy for you to use that with my name.

From: Aisha Patel
Thank you both. "I walked in thinking our close problem was unique to us. I walked out with a plan and two people to call." Fine to quote me, but please let me see the post first.

From: Marcus Hale
Great evening, and thanks for the introduction to Priya. "It felt like a working session with peers, not a vendor dinner." Please keep me anonymous if you share anything.

From: Kenji Mori
"Rare to hear CFOs be this candid about what is not working." Please keep this between us for now; our compliance team is strict about public comments.

From: Ben Carver
Thanks for having me. Good wine, good people. Talk soon.

Feedback form
Q: What was most useful about the evening?
A: Hearing how other CFOs keep a human review step around AI before it touches anything the auditors see.
Q: May we quote you anonymously?
A: Yes`;

export function defaultLemonEdgeTeam(): LemonEdgeAttendee[] {
  return [
    { id: "le-0", name: "Pratham Sharma", role: "Marketing Associate, North America" },
    { id: "le-1", name: "Jordan Ellery (sample)", role: "Sales Director, North America" },
  ];
}

export function defaultBudgetLines(venueMinSpend = 0): BudgetLine[] {
  return [
    { id: "b-venue", label: "Venue minimum spend (covers food and wine)", amount: venueMinSpend },
    { id: "b-food", label: "Food and wine above minimum", amount: 0 },
    { id: "b-gifts", label: "Gifts and sends", amount: 0 },
    { id: "b-print", label: "Printing and place cards", amount: 0 },
    { id: "b-transport", label: "Transport", amount: 0 },
    { id: "b-other", label: "Other", amount: 0 },
  ];
}

export const CHECKLIST_LABELS = [
  "Venue confirmed and deposit paid",
  "Menu chosen",
  "Wine pairing agreed",
  "Dietary needs collected",
  "Host briefed with 3 questions",
  "RSVPs confirmed one week out",
  "Reconfirmed the day before",
  "Place cards printed",
  "Waitlist ready",
  "LemonEdge attendees briefed with guest one-pagers",
];

export function defaultChecklist(doneCount = 0): ChecklistItem[] {
  return CHECKLIST_LABELS.map((label, i) => ({ id: `c-${i}`, label, done: i < doneCount }));
}

export function defaultRunOfShow(): RunOfShowItem[] {
  return [
    { id: "r-0", time: "6:45pm", label: "LemonEdge arrives; check room, place cards, wine" },
    { id: "r-1", time: "7:00pm", label: "Arrivals and drinks" },
    { id: "r-2", time: "7:30pm", label: "Seated; 2-minute welcome from LemonEdge" },
    { id: "r-3", time: "7:35pm", label: "Host opens with a 5-minute story" },
    { id: "r-4", time: "7:40pm", label: "Conversation, guided by the host's 3 questions" },
    { id: "r-5", time: "9:15pm", label: "Closing question around the table" },
    { id: "r-6", time: "9:30pm", label: "Close; cars arranged for guests who want them" },
  ];
}

export function blankWorkspace(dinner: Dinner, opts: { venues?: Venue[]; guests?: Guest[] } = {}): Workspace {
  return {
    dinner,
    venues: opts.venues ?? SAMPLE_VENUES.map((v) => ({ ...v })),
    guests: opts.guests ?? [],
    lemonEdgeTeam: defaultLemonEdgeTeam(),
    seats: Array.from({ length: Math.max(4, dinner.seats) }, (_, i) => ({ position: i, occupant: i === 0 ? "host" : null })),
    budgetLines: defaultBudgetLines(),
    checklist: defaultChecklist(),
    runOfShow: defaultRunOfShow(),
    notes: "",
    followUps: [],
    results: { impressions: 0, reactions: 0, comments: 0, reposts: 0 },
  };
}

/** Sample guests as fresh, unscored records (used by "Use sample list"). */
export function sampleGuestRecords(): Guest[] {
  return SAMPLE_GUESTS.map((g) => ({ ...g, signals: [...g.signals], status: "Shortlisted", engagedWithPost: false, meetingBooked: false, pipeline: 0 }));
}

export function sampleDinner(): Dinner {
  return {
    id: "dinner-vol-1",
    volume: 1,
    name: "The Close Table, Vol. 1",
    topic: "Getting quarter-end close from weeks to days",
    topicPresetId: "close",
    date: "2027-04-22",
    time: "19:00",
    city: "New York",
    seats: 12,
    budget: 9000,
    audience: "Mixed",
    hostName: "Eleanor Whitcombe",
    hostRole: "Chief Financial Officer",
    hostFirm: "Harborline Capital",
    venueId: "v-larkspur",
    stepApprovals: {
      plan: approvedAt("2027-02-24T15:05:00.000Z"),
      venue: approvedAt("2027-02-26T17:20:00.000Z"),
      guests: approvedAt("2027-03-03T16:40:00.000Z"),
      seating: approvedAt("2027-04-19T15:10:00.000Z"),
      ops: approvedAt("2027-04-21T18:30:00.000Z"),
    },
    createdAt: "2027-02-20T14:00:00.000Z",
  };
}

export function sampleWorkspace(): Workspace {
  const dinner = sampleDinner();
  const sharpened = fallbackSharpen({ dinner: toDinnerLite(dinner) });
  dinner.sharpened = { ...sharpened, source: "template", approval: approvedAt("2027-02-24T15:02:00.000Z") };

  const venues = SAMPLE_VENUES.map((v) => ({ ...v }));
  venues[0].notes = "Private room has a proper door. Ask about the sommelier pairing for 12.";
  venues[0].verified = true;

  let guests: Guest[] = SAMPLE_GUESTS.map((g) => {
    const r = SAMPLE_RESULTS[g.id] ?? {};
    return {
      ...g,
      signals: [...g.signals],
      status: SAMPLE_STATUS[g.id] ?? "Shortlisted",
      engagedWithPost: !!r.engaged,
      meetingBooked: !!r.meeting,
      pipeline: r.pipeline ?? 0,
    };
  });
  guests = guests.map((g) => ({ ...g, score: rulesScore(g, dinner) }));
  const ws0 = blankWorkspace(dinner, { venues, guests });
  const mix = recommendMix(guests, dinner.seats, ws0.lemonEdgeTeam.length);
  guests = guests.map((g) => ({ ...g, mixRole: mix[g.id]?.mixRole, recommended: mix[g.id]?.recommended }));

  // Invite drafts for everyone invited (all approved and sent).
  const lite = toDinnerLite(dinner);
  const invited = guests.filter((g) => g.status !== "Shortlisted");
  const peers = guests.filter((g) => g.status === "Attended" || g.status === "Accepted").slice(0, 3);
  const drafts = fallbackInviteDrafts({ dinner: lite, guests: invited.map(toGuestLite), confirmedPeers: peers.map((p) => ({ id: p.id, name: p.name, title: p.title, firm: p.firm })) });
  // Guest one-pagers for accepted guests (all approved before the dinner).
  const accepted = guests.filter((g) => g.status === "Attended" || g.status === "Accepted");
  const briefs = fallbackGuestBriefs({ dinner: lite, guests: accepted.map(toGuestLite) });
  guests = guests.map((g) => {
    const d = drafts.drafts.find((x) => x.guestId === g.id);
    const b = briefs.briefs.find((x) => x.guestId === g.id);
    const bIdx = accepted.findIndex((a) => a.id === g.id);
    return {
      ...g,
      inviteDraft: d ? { subject: d.subject, body: d.body, source: "template", approval: approvedAt("2027-03-04T14:10:00.000Z") } : undefined,
      brief: b
        ? { summary: b.summary, whyTheyMatter: b.whyTheyMatter, signals: b.signals, conversationStarter: b.conversationStarter, source: "template", approval: approvedAt(bIdx < 6 ? "2027-04-19T16:00:00.000Z" : "2027-04-20T10:15:00.000Z") }
        : undefined,
    };
  });

  const ranking = fallbackRankVenues({ dinner: lite, venues });

  const ws: Workspace = {
    ...ws0,
    guests,
    venueRanking: { items: ranking.ranked, source: "template", approval: approvedAt("2027-02-26T17:15:00.000Z") },
    budgetLines: [
      { id: "b-venue", label: "Venue minimum spend (covers food and wine)", amount: 6000 },
      { id: "b-food", label: "Food and wine above minimum", amount: 900 },
      { id: "b-gifts", label: "Gifts and sends", amount: 1100 },
      { id: "b-print", label: "Printing and place cards", amount: 150 },
      { id: "b-transport", label: "Transport", amount: 450 },
      { id: "b-other", label: "Other", amount: 200 },
    ],
    checklist: defaultChecklist(10),
    notes: SAMPLE_NOTES,
    replies: SAMPLE_REPLIES,
    results: { impressions: 18400, reactions: 312, comments: 41, reposts: 27 },
  };
  ws.seats = autoSeat(ws);

  // Follow-ups for attendees: 2 approved and done, 7 drafts waiting for approval.
  const attended = guests.filter((g) => g.status === "Attended");
  const fu = fallbackFollowUps({ dinner: lite, notes: SAMPLE_NOTES, guests: attended.map(toGuestLite), allGuests: guests.map(toGuestLite) });
  ws.followUps = fu.followUps.map((f, i) => ({
    id: `fu-${f.guestId}`,
    ...f,
    dueDate: addDays(dinner.date, f.owner === "Sales" ? 7 : 14),
    done: i < 2,
    source: "template",
    approval: i < 2 ? approvedAt("2027-04-23T15:30:00.000Z") : { state: "draft" },
  }));
  return ws;
}

export function createSampleState(): AppState {
  const ws = sampleWorkspace();
  return {
    version: STATE_VERSION,
    activeId: ws.dinner.id,
    workspaces: { [ws.dinner.id]: ws },
    order: [ws.dinner.id],
  };
}
