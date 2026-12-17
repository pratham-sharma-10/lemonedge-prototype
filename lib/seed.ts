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
import { budgetPlan, defaultTeam, syncBudget } from "./v2";
import { fallbackGatherQuotes, mergeQuotes, quotePeople } from "./voices";

export const STORAGE_KEY = "close-table:v1";
export const STATE_VERSION = 5;

const approvedAt = (iso: string): ApprovalStatus => ({ state: "approved", approvedAt: iso, approvedBy: "Pratham" });

export const SAMPLE_VENUES: Venue[] = [
  { id: "v-larkspur", name: "The Larkspur Room", type: "Restaurant private room", neighborhood: "Midtown East", capacity: 16, minSpend: 3000, noise: "Quiet", priceBand: "$$$", wine: "Strong", notes: "", verified: false },
  { id: "v-aldine", name: "The Aldine Hotel, Library Room", type: "Hotel private dining", neighborhood: "Midtown West", capacity: 18, minSpend: 3200, noise: "Quiet", priceBand: "$$$", wine: "Good", notes: "", verified: false },
  { id: "v-hollis", name: "Hollis & Vane Club", type: "Members' club", neighborhood: "Flatiron", capacity: 14, minSpend: 3900, noise: "Quiet", priceBand: "$$$$", wine: "Strong", notes: "", verified: false },
  { id: "v-meridian", name: "Meridian Yard Kitchen", type: "Restaurant private room", neighborhood: "Hudson Yards", capacity: 24, minSpend: 2600, noise: "Moderate", priceBand: "$$$", wine: "Good", notes: "", verified: false },
  { id: "v-copperfig", name: "Copper Fig", type: "Restaurant private room", neighborhood: "West Village", capacity: 12, minSpend: 2000, noise: "Lively", priceBand: "$$", wine: "Basic", notes: "", verified: false },
  { id: "v-thornbury", name: "Thornbury House", type: "Members' club", neighborhood: "Upper East Side", capacity: 30, minSpend: 6500, noise: "Moderate", priceBand: "$$$$", wine: "Strong", notes: "", verified: false },
];

type SeedGuest = Omit<Guest, "status" | "engagedWithPost" | "meetingBooked" | "pipeline">;

export const SAMPLE_GUESTS: SeedGuest[] = [
  // Customers (5), from the customer roster
  { id: "g-priya", name: "Priya Raman", title: "Chief Financial Officer", firm: "Calder Ridge Capital", firmType: "PE", aumBand: "$5-10B", relationship: "Client", city: "New York", signals: ["Cut quarter-end close from 22 to 9 business days", "Moved LP reporting off spreadsheets"], notes: "Customer for two years. Happy to act as a reference." },
  { id: "g-james", name: "James Whitaker", title: "Chief Financial Officer", firm: "Saltmarsh Capital", firmType: "PE", aumBand: "$10-25B", relationship: "Client", city: "New York", signals: ["Consolidated three fund administrators into one", "Posted about LP reporting on LinkedIn"], notes: "Strong views on administrator oversight." },
  { id: "g-marta", name: "Marta Lindqvist", title: "Head of Fund Finance", firm: "Lantern Hill Equity", firmType: "PE", aumBand: "$1-5B", relationship: "Client", city: "Boston", signals: ["Automated capital call and distribution notices", "Hiring 2 fund accountants"], notes: "Very detailed; loves process conversations." },
  { id: "g-daniel", name: "Daniel Okafor", title: "Chief Operating Officer", firm: "Bramblewood Partners", firmType: "PE", aumBand: "$1-5B", relationship: "Client", city: "New York", signals: ["Launched an evergreen vehicle last year"], notes: "Advocated for us last quarter, so rotated out this time." },
  { id: "g-grace", name: "Grace Liu", title: "Fund Controller", firm: "Oakfen Equity", firmType: "PE", aumBand: "<$1B", relationship: "Client", city: "New York", signals: ["Closed Fund II in Q1"], notes: "Account on watch; Customer Success to check in first." },
  // Prospects (17), private equity only
  { id: "g-sofia", name: "Sofia Marchetti", title: "Founding Partner", firm: "Kestrel Point Partners", firmType: "PE", aumBand: "$25B+", relationship: "Prospect", city: "New York", signals: ["Speaking at a private markets ops conference", "Sits on an industry association board"], notes: "Widely respected industry voice. Others will say yes if she does." },
  { id: "g-robert", name: "Robert Ashdown", title: "Managing Partner", firm: "Ironbark Partners", firmType: "PE", aumBand: "$25B+", relationship: "Prospect", city: "Greenwich", signals: ["Launching an evergreen vehicle", "Keynote at a private wealth forum"], notes: "Widely respected; rarely accepts vendor invitations." },
  { id: "g-victoria", name: "Victoria Hensley", title: "Chief Financial Officer", firm: "Blackmere Partners", firmType: "PE", aumBand: "$25B+", relationship: "Prospect", city: "New York", signals: ["Sits on the board of a private equity CFO association", "Keynote at a fund finance conference"], notes: "Introduced by a LemonEdge investor. Peers say yes when she does." },
  { id: "g-marcus", name: "Marcus Hale", title: "Chief Financial Officer", firm: "Northgate Partners", firmType: "PE", aumBand: "$10-25B", relationship: "Prospect", city: "New York", signals: ["Closed Fund IV ($2.1B) in Q1", "Posted about quarter-end close on LinkedIn"], notes: "Team stretched after the fund close. Open opportunity in the CRM." },
  { id: "g-aisha", name: "Aisha Patel", title: "Chief Financial Officer", firm: "Meridian Crest Capital", firmType: "PE", aumBand: "$5-10B", relationship: "Prospect", city: "New York", signals: ["New CFO in last 6 months", "Hiring 2 fund accountants"], notes: "Inherited a spreadsheet-heavy close." },
  { id: "g-ben", name: "Ben Carver", title: "Chief Operating Officer", firm: "Starling Gate Partners", firmType: "PE", aumBand: "$1-5B", relationship: "Prospect", city: "New York", signals: ["Reviewing its fund administrator", "Said at a conference their close takes 25+ business days"], notes: "" },
  { id: "g-kenji", name: "Kenji Mori", title: "Head of Fund Finance", firm: "Granite Bay Partners", firmType: "PE", aumBand: "$5-10B", relationship: "Prospect", city: "New York", signals: ["Hiring 2 fund accountants", "Moving the close off legacy spreadsheets"], notes: "Curious about AI controls." },
  { id: "g-elena", name: "Elena Petrova", title: "Chief Operating Officer", firm: "Fernhill Capital", firmType: "PE", aumBand: "$10-25B", relationship: "Prospect", city: "New York", signals: ["Speaking at a private markets ops conference on AI in fund operations"], notes: "" },
  { id: "g-samuel", name: "Samuel Reyes", title: "Chief Financial Officer", firm: "Copperleaf Equity", firmType: "PE", aumBand: "$5-10B", relationship: "Prospect", city: "New York", signals: ["Launching an evergreen vehicle", "New COO in last 6 months"], notes: "Moved up from the waitlist a week out." },
  { id: "g-arjun", name: "Arjun Mehta", title: "Finance Director", firm: "Redfern Credit Partners", firmType: "PE", aumBand: "$1-5B", relationship: "Prospect", city: "New York", signals: ["Closed Fund II ($900M) in Q2", "Hiring 2 fund accountants"], notes: "Private credit; loan-level data is the pain." },
  { id: "g-laura", name: "Laura Kim", title: "Chief Financial Officer", firm: "Summit Arch Partners", firmType: "PE", aumBand: "$10-25B", relationship: "Prospect", city: "New York", signals: ["New CFO in last 6 months", "Posted about LP reporting on LinkedIn"], notes: "" },
  { id: "g-thomas", name: "Thomas Avery", title: "Chief Operating Officer", firm: "Ashcombe Capital", firmType: "PE", aumBand: "$5-10B", relationship: "Prospect", city: "New York", signals: ["Reviewing its fund administrator"], notes: "" },
  { id: "g-natalie", name: "Natalie Ford", title: "Finance Director", firm: "Wrenfield Capital", firmType: "PE", aumBand: "$1-5B", relationship: "Prospect", city: "New York", signals: ["Posted about LP reporting on LinkedIn"], notes: "" },
  { id: "g-olivia", name: "Olivia Grant", title: "Chief Financial Officer", firm: "Tidewater Equity Partners", firmType: "PE", aumBand: "$1-5B", relationship: "Prospect", city: "New York", signals: ["Closed Fund III in Q4"], notes: "" },
  { id: "g-david", name: "David Lindgren", title: "Fund Controller", firm: "Westbrook Hollow Capital", firmType: "PE", aumBand: "<$1B", relationship: "Prospect", city: "Jersey City", signals: ["Posted about quarter-end close on LinkedIn"], notes: "" },
  { id: "g-chloe", name: "Chloe Bennett", title: "Chief Operating Officer", firm: "Pinecrest Equity", firmType: "PE", aumBand: "<$1B", relationship: "Prospect", city: "New York", signals: ["Exploring co-investment reporting"], notes: "" },
  { id: "g-isabel", name: "Isabel Moreno", title: "Finance Director", firm: "Larchmont Capital", firmType: "PE", aumBand: "<$1B", relationship: "Prospect", city: "New York", signals: ["Joined from an audit practice"], notes: "" },
];

const SAMPLE_STATUS: Record<string, GuestStatus> = {
  // 11 guests attended, plus the host: 12 finance leaders.
  "g-priya": "Attended",
  "g-james": "Attended",
  "g-sofia": "Attended",
  "g-victoria": "Attended",
  "g-marcus": "Attended",
  "g-aisha": "Attended",
  "g-ben": "Attended",
  "g-kenji": "Attended",
  "g-elena": "Attended",
  "g-samuel": "Attended", // from the waitlist
  "g-arjun": "Attended",
  "g-marta": "Declined",
  "g-laura": "Declined", // accepted, then cancelled the week before
  "g-robert": "Declined",
  "g-natalie": "Declined",
  "g-olivia": "Declined",
  "g-thomas": "Declined",
  "g-david": "Waitlist",
  "g-chloe": "Waitlist",
  "g-grace": "Invited",
  "g-isabel": "Invited",
  "g-daniel": "Shortlisted",
};

const SAMPLE_RESULTS: Record<string, { meeting?: boolean; pipeline?: number; engaged?: boolean; heat?: "Hot" | "Warm" | "Cold" }> = {
  "g-marcus": { meeting: true, pipeline: 240000, heat: "Hot" },
  "g-aisha": { meeting: true, pipeline: 180000, heat: "Hot" },
  "g-ben": { meeting: true, heat: "Warm" },
  "g-kenji": { meeting: true, heat: "Warm" },
  "g-elena": { heat: "Warm" },
  "g-arjun": { heat: "Warm" },
  "g-samuel": { heat: "Cold" },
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
- Victoria (Blackmere): pushed the room on what "done" means for a close; offered to co-host the next one.
- Arjun (Redfern Credit): loan-level data is the bottleneck in private credit; wants to compare notes.
- Samuel (Copperleaf): quiet most of the night; launching an evergreen vehicle next year.
- James (Saltmarsh, client): explained consolidating three administrators into one; strong voice on administrator oversight.
- Sofia (Kestrel Point): set the tone early; said the best finance teams decide what not to report.

Follow-up threads
- Marcus: wants an intro to Priya on look-through LP reporting.
- Aisha: interested in how others sequenced the close fix against hiring.
- Ben: would value a peer call with James on administrator oversight.
- Kenji: asked for anything written on AI controls in fund accounting.
- Elena: wants anonymized examples for her talk.
- Victoria: happy to co-host Vol. 2 on LP reporting.`;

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
  "Photo consent collected at RSVP",
  "Gift and hospitality policy checked by Finance",
  "Each guest's question printed on their place card",
];

export function defaultChecklist(doneCount = 0): ChecklistItem[] {
  return CHECKLIST_LABELS.map((label, i) => ({ id: `c-${i}`, label, done: i < doneCount }));
}

export function defaultRunOfShow(): RunOfShowItem[] {
  return [
    { id: "r-0", time: "6:30pm", label: "Photographer shoots the room set: table, place cards, menus (no people)" },
    { id: "r-1", time: "6:45pm", label: "LemonEdge arrives; check place cards (each with the guest's own question) and wine" },
    { id: "r-2", time: "7:00pm", label: "Arrivals and drinks; photos only of guests who said yes" },
    { id: "r-3", time: "7:30pm", label: "Seated; 2-minute welcome from the executive sponsor, no slides" },
    { id: "r-4", time: "7:35pm", label: "The one-number opener: days to close, written down and read out unnamed" },
    { id: "r-5", time: "7:40pm", label: "Host's 5-minute story, then the 3 questions" },
    { id: "r-6", time: "9:15pm", label: "Closing question around the table" },
    { id: "r-7", time: "9:30pm", label: "Optional group photo; close" },
    { id: "r-8", time: "Next day 9am", label: "\"What the table said\" card and consented photos to every guest" },
  ];
}

export function blankWorkspace(dinner: Dinner, opts: { venues?: Venue[]; guests?: Guest[] } = {}): Workspace {
  return {
    dinner,
    venues: opts.venues ?? SAMPLE_VENUES.map((v) => ({ ...v })),
    guests: opts.guests ?? [],
    lemonEdgeTeam: defaultLemonEdgeTeam(),
    seats: Array.from({ length: Math.max(4, dinner.seats) }, (_, i) => ({ position: i, occupant: i === 0 ? "host" : null })),
    budgetLines: budgetPlan(dinner, 2).lines,
    checklist: defaultChecklist(),
    team: defaultTeam(),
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
    seats: 14, // 12 finance leaders (host included) + 2 from LemonEdge
    budget: 5000,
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
      heat: r.heat,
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
    checklist: defaultChecklist(10),
    notes: SAMPLE_NOTES,
    replies: SAMPLE_REPLIES,
    results: { impressions: 18400, reactions: 312, comments: 41, reposts: 27, coHosts: 1 },
    team: defaultTeam(),
  };
  syncBudget(ws);
  ws.seats = autoSeat(ws);
  // Quotes found in the sample replies, so Results can count approved quotes.
  const gathered = fallbackGatherQuotes({
    notes: SAMPLE_NOTES,
    replies: SAMPLE_REPLIES,
    people: quotePeople(ws).map((p) => ({ id: p.id, name: p.name, title: p.title, firm: p.firm })),
  });
  let qn = 0;
  ws.quotes = mergeQuotes([], gathered.quotes, () => `q-${qn++}`).quotes;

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
