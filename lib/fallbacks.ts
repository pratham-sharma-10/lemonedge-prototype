// Deterministic, template-based output for every AI feature. Used when no API key is set
// or a model call fails, so the demo never breaks. Pure functions: safe on server and client.
import type {
  ContentPackInput,
  ContentPackOutput,
  FollowUpsInput,
  FollowUpsOutput,
  GuestBriefInput,
  GuestBriefOutput,
  GuestLite,
  InviteDraftInput,
  InviteDraftOutput,
  RankVenuesInput,
  RankVenuesOutput,
  ScoreGuestsInput,
  ScoreGuestsOutput,
  SharpenInput,
  SharpenOutput,
} from "./ai-contracts";
import type { Guest, Venue } from "./types";
import { CLOSING_QUESTION, findPreset, topicPhrase } from "./presets";
import { rulesScore, roomRole } from "./scoring";
import { enforcePackRules, sanitizePublic, stripDashes } from "./content-rules";
import { firstName, formatDate, formatTime, money, parseDate } from "./utils";
import { sharedTheme } from "./seating";
import { allInCost } from "./v2";

const asGuest = (g: GuestLite): Guest => ({
  ...g,
  signals: g.signals ?? [],
  notes: g.notes ?? "",
  engagedWithPost: false,
  meetingBooked: false,
  pipeline: 0,
});

export function listJoin(items: string[]) {
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

/* ---------------------------------- Plan --------------------------------- */

export function fallbackSharpen({ dinner }: SharpenInput): SharpenOutput {
  const preset = findPreset(dinner.topic, dinner.topicPresetId);
  if (preset) {
    return { title: preset.sharpTitle, questions: preset.questions, closingQuestion: CLOSING_QUESTION };
  }
  const topic = (dinner.topic || "Your topic").trim().replace(/[.?!]+$/, "");
  const phrase = topicPhrase(dinner.topic);
  return {
    title: `${topic}: what is really working, and what is not`,
    questions: [
      `Where does ${phrase} cost your team the most time or sleep today?`,
      "What have you tried that worked better than you expected, and what did not?",
      "What would you need to see from peers before changing how your firm does this?",
    ],
    closingQuestion: CLOSING_QUESTION,
  };
}

/* ---------------------------------- Venue -------------------------------- */

const GOOD_AREAS = ["midtown", "hudson yards"];
const NEAR_AREAS = ["nomad", "flatiron", "chelsea", "murray hill", "bryant park", "grand central", "upper east", "columbus circle"];

export function scoreVenue(v: Venue, seats: number, budget: number) {
  const parts: { pts: number; good?: string; bad?: string }[] = [];
  // Seats: fits the table without feeling empty.
  if (v.capacity < seats) parts.push({ pts: 0, bad: `too small for ${seats}` });
  else if (v.capacity <= seats * 1.6) parts.push({ pts: 25, good: `right-sized for ${seats}` });
  else if (v.capacity <= seats * 2.5) parts.push({ pts: 16, bad: "a little large, may feel empty" });
  else parts.push({ pts: 8, bad: "too large for one conversation" });
  // Budget: rank on the all-in cost (minimum spend + tax + tip + photographer + print), not the headline minimum.
  const allIn = allInCost(v.minSpend);
  const share = budget > 0 ? allIn / budget : 2;
  if (share <= 0.9) parts.push({ pts: 20, good: `${money(allIn)} all in, inside the budget with headroom` });
  else if (share <= 1) parts.push({ pts: 15, good: `${money(allIn)} all in, fits the budget` });
  else if (share <= 1.1) parts.push({ pts: 5, bad: `${money(allIn)} all in, over budget by ${money(allIn - budget)}` });
  else parts.push({ pts: 0, bad: `${money(allIn)} all in, over budget by ${money(allIn - budget)}` });
  // Noise: one conversation across the table.
  if (v.noise === "Quiet") parts.push({ pts: 25, good: "quiet enough for one conversation" });
  else if (v.noise === "Moderate") parts.push({ pts: 13, bad: "moderate noise, check the room's doors" });
  else parts.push({ pts: 0, bad: "too lively for one table conversation" });
  // Location.
  const hood = v.neighborhood.toLowerCase();
  if (GOOD_AREAS.some((a) => hood.includes(a))) parts.push({ pts: 15, good: `easy from offices in ${v.neighborhood}` });
  else if (NEAR_AREAS.some((a) => hood.includes(a))) parts.push({ pts: 9, bad: "short ride from Midtown" });
  else parts.push({ pts: 3, bad: "a trek from Midtown offices" });
  // Wine.
  if (v.wine === "Strong") parts.push({ pts: 15, good: "strong wine program" });
  else if (v.wine === "Good") parts.push({ pts: 9 });
  else parts.push({ pts: 2, bad: "basic wine list, guests will notice" });
  const score = Math.max(0, Math.min(100, parts.reduce((a, p) => a + p.pts, 0)));
  const goods = parts.filter((p) => p.good).sort((a, b) => b.pts - a.pts).map((p) => p.good!);
  const bad = parts.filter((p) => p.bad).sort((a, b) => a.pts - b.pts)[0]?.bad;
  const strengths = goods.length ? cap(listJoin(goods.slice(0, 2))) : "Workable option";
  const tradeoffText = bad ?? (v.priceBand === "$$$$" ? "top price band, so keep extras tight" : "none obvious; verify the room in person");
  const tradeoff = `${strengths}. Tradeoff: ${tradeoffText}.`;
  return { score, tradeoff };
}

export function fallbackRankVenues({ dinner, venues }: RankVenuesInput): RankVenuesOutput {
  const ranked = venues
    .map((v) => ({ venueId: v.id, ...scoreVenue(v, dinner.seats, dinner.budget) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  return { ranked };
}

/* ---------------------------------- Guests ------------------------------- */

export function fallbackScoreGuests({ dinner, guests }: ScoreGuestsInput): ScoreGuestsOutput {
  return {
    scores: guests.map((g) => {
      const s = rulesScore(asGuest(g), dinner);
      return { guestId: g.id, breakdown: s.breakdown, why: s.why };
    }),
  };
}

function signalHook(g: GuestLite): string {
  const s = (g.signals ?? []).join(" ").toLowerCase();
  if (/closed fund/.test(s)) return "With a fund close just behind you, I suspect you have a sharp view on what the extra reporting load really looks like.";
  if (/new cfo|new coo|joined|appointed/.test(s)) return "As someone who has recently stepped into the role, your fresh eyes on how things are done would add a lot.";
  if (/hiring/.test(s)) return "I know you are building out the team, and how you think about headcount versus process would add a lot.";
  if (/speaking|panel|keynote/.test(s)) return "I saw you are speaking on this soon, and I think the group would value your view before you take the stage.";
  if (/posted|wrote|published/.test(s)) return "Your recent post on this struck a chord with a few of us, and I would love the group to hear more.";
  if (/evergreen|launch/.test(s)) return "With a new vehicle in the works, your perspective on operating it day to day would be very relevant.";
  if (/admin|rfp|review/.test(s)) return "Given you are looking hard at your operating model, I think you would get a lot from the room, and give a lot back.";
  return "I think you would both enjoy the conversation and add a great deal to it.";
}

export function fallbackInviteDrafts({ dinner, guests, confirmedPeers }: InviteDraftInput): InviteDraftOutput {
  const phrase = topicPhrase(dinner.topic, dinner.topicPresetId);
  const d = parseDate(dinner.date);
  const dateLine = d ? `${formatDate(dinner.date, "long").replace(/, \d{4}$/, "")} at ${formatTime(dinner.time)}` : "an evening this spring";
  return {
    drafts: guests.map((g) => {
      const peers = confirmedPeers.filter((p) => p.id !== g.id).slice(0, 3);
      const peerLine = peers.length
        ? `A few peers have already said yes, including ${listJoin(peers.map((p) => `${p.name} (${p.firm})`))}.`
        : "I am keeping the group to about a dozen people and will share who is coming once it settles.";
      const body = [
        `Dear ${firstName(g.name)},`,
        "",
        `I am hosting a small dinner for private markets finance leaders in ${dinner.city || "New York"} on ${dateLine}, and I would very much like you to join us.`,
        "",
        `The evening is built around one question: ${phrase}. ${signalHook(g)}`,
        "",
        peerLine,
        "",
        "It is off the record under the Chatham House Rule. There are no slides and no sales pitch. LemonEdge is kindly organizing the evening; they will say a two-minute welcome and then simply take part in the conversation.",
        "",
        "Would you be able to join? A one-line reply is perfect.",
        "",
        "Warm regards,",
        dinner.hostName || "[Host name]",
        [dinner.hostRole, dinner.hostFirm].filter(Boolean).join(", "),
      ].join("\n");
      return {
        guestId: g.id,
        subject: `Dinner on ${d ? formatDate(dinner.date, "short").replace(/, \d{4}$/, "") : "a spring evening"}: ${phrase}`,
        body: stripDashes(body),
      };
    }),
  };
}

function conversationStarter(g: GuestLite, phrase: string): string {
  const s = (g.signals ?? []).join(" ").toLowerCase();
  if (/closed fund/.test(s)) return "Ask how the team absorbed the extra reporting and investor onboarding after the fund close.";
  if (/new cfo|new coo|joined|appointed/.test(s)) return "Ask what they changed first in their first six months, and what they decided to leave alone.";
  if (/hiring/.test(s)) return "Ask which fund accounting roles are hardest to hire for right now, and whether that changes how they think about process.";
  if (/speaking|panel|keynote/.test(s)) return "Ask what they plan to say on stage and what they expect peers to push back on.";
  if (/posted|wrote|published/.test(s)) return "Reference their recent post and ask what reaction they got from peers.";
  if (/evergreen|launch/.test(s)) return "Ask what has been hardest about running the new vehicle day to day.";
  if (/admin|rfp|review/.test(s)) return "Ask what they would change about how work is split between their team and their administrator.";
  return `Ask where ${phrase} sits on their list for this year, and what is in the way.`;
}

export function fallbackGuestBriefs({ dinner, guests }: GuestBriefInput): GuestBriefOutput {
  const phrase = topicPhrase(dinner.topic, dinner.topicPresetId);
  return {
    briefs: guests.map((g) => {
      const guest = asGuest(g);
      const role = roomRole(guest);
      const score = rulesScore(guest, dinner);
      const roleLine =
        role === "Magnet"
          ? "One of the evening's magnets: their presence helps others say yes, so the host should bring them in early."
          : role === "Client"
            ? "A happy client. Their honest story is the most credible thing in the room, so let them tell it."
            : "A target prospect. The goal tonight is a good conversation and a reason to talk again, not a pitch.";
      return {
        guestId: g.id,
        summary: `${g.title} at ${g.firm}, a ${g.firmType === "Fund admin" ? "fund administrator" : g.firmType === "PE" ? "private equity firm" : g.firmType.toLowerCase()} with ${g.aumBand} in assets. Relationship: ${g.relationship.toLowerCase()}.`,
        whyTheyMatter: `${score.why} ${roleLine}`,
        signals: g.signals ?? [],
        conversationStarter: conversationStarter(g, phrase),
      };
    }),
  };
}

/* ---------------------------------- Notes -------------------------------- */

export interface ParsedNotes {
  themes: { label: string; detail: string }[];
  bullets: string[];
  sections: { heading: string; bullets: string[] }[];
}

export function parseNotes(notes: string): ParsedNotes {
  const lines = (notes || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const sections: { heading: string; bullets: string[] }[] = [];
  let current = { heading: "", bullets: [] as string[] };
  for (const line of lines) {
    const bullet = /^[-*\u2022]\s+/.test(line) || /^\d+[.)]\s+/.test(line);
    if (bullet) {
      current.bullets.push(line.replace(/^([-*\u2022]|\d+[.)])\s+/, ""));
    } else {
      if (current.heading || current.bullets.length) sections.push(current);
      current = { heading: line.replace(/:$/, ""), bullets: [] };
    }
  }
  if (current.heading || current.bullets.length) sections.push(current);
  const all = sections.flatMap((s) => s.bullets);
  const themeSection = sections.find((s) => /theme|takeaway|key point|what we heard/i.test(s.heading));
  const source = (themeSection?.bullets.length ? themeSection.bullets : all).slice(0, 3);
  const themes = source.map((b) => {
    const idx = b.indexOf(":");
    if (idx > 0 && idx < 60) return { label: b.slice(0, idx).trim(), detail: b.slice(idx + 1).trim() };
    const words = b.split(/\s+/);
    return { label: words.slice(0, 6).join(" ").replace(/[,.;]$/, ""), detail: b };
  });
  return { themes, bullets: all, sections };
}

function firstSentence(s: string, max = 220) {
  const m = /^(.+?[.!?])(\s|$)/.exec(s);
  const out = (m ? m[1] : s).trim();
  return out.length > max ? out.slice(0, max - 3).replace(/\s+\S*$/, "") + "..." : out;
}

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const low = (s: string) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

/* --------------------------------- Content ------------------------------- */

export function fallbackContentPack({ dinner, notes, forbidden, attendeeCount }: ContentPackInput): ContentPackOutput {
  const phrase = topicPhrase(dinner.topic, dinner.topicPresetId);
  const n = attendeeCount > 0 ? attendeeCount : dinner.seats || 12;
  const parsed = parseNotes(notes);
  const themes = parsed.themes.length
    ? parsed.themes
    : [
        { label: "The work is in the data, not the accounting", detail: "Most of the time goes into gathering and checking inputs before any real accounting starts." },
        { label: "Spreadsheets are a risk, not just a nuisance", detail: "Several leaders said key-person risk worries them more than the hours." },
        { label: "Peers trust peers", detail: "The most useful ideas came from people who had already tried something and could say what went wrong." },
      ];
  while (themes.length < 3) themes.push({ label: "Peers trust peers", detail: "The most useful ideas came from people who had already tried something and could say what went wrong." });
  const t = themes.slice(0, 3).map((x) => ({ label: cap(sanitizePublic(x.label, forbidden)).replace(/[.:;]$/, ""), detail: cap(sanitizePublic(firstSentence(x.detail), forbidden)) }));

  const linkedin = [
    `3 things ${n} private markets CFOs told us about ${phrase}.`,
    "",
    `We recently hosted a small, off-the-record dinner in ${dinner.city || "New York"}. No slides and no pitch, just one honest conversation between people who live this every quarter.`,
    "",
    `1. ${t[0].label}. ${t[0].detail}`,
    "",
    `2. ${t[1].label}. ${t[1].detail}`,
    "",
    `3. ${t[2].label}. ${t[2].detail}`,
    "",
    "The thread running through all three: the teams making progress treated this as an operating habit, not a one-off project, and they learned the most from peers who had already tried it.",
    "",
    "Thank you to our host and to every guest who gave up an evening to compare notes so openly.",
    "",
    "If you lead finance or operations at a private markets firm: what is the one thing you would change about how your team handles this?",
  ].join("\n");

  const xThread = [
    `We hosted ${n} private markets finance leaders for an off-the-record dinner on ${phrase}. No slides, no pitch. Three things we heard:`,
    `${t[0].label}. ${firstSentence(t[0].detail, 200)}`,
    `${t[1].label}. ${firstSentence(t[1].detail, 200)}`,
    `${t[2].label}. ${firstSentence(t[2].detail, 200)}`,
    "The question we closed on: what is the one thing you would change about how your firm handles this? We would like to hear yours.",
  ];

  const videoHooks = [
    {
      hook: `${n} CFOs, one table, no slides. Here is what they said about ${phrase}.`,
      outline: [
        "0 to 5s: host or LemonEdge speaker says the hook straight to camera, no intro.",
        `5 to 20s: one theme in plain words: ${low(t[0].label)}.`,
        "20 to 30s: end on the closing question and ask viewers to answer in the comments. Captions on.",
      ],
    },
    {
      hook: `"${t[1].label}." That is what a table of private markets CFOs told us. Here is why.`,
      outline: [
        "0 to 5s: pose the question as if to the viewer.",
        `5 to 20s: the honest answer from the room: ${firstSentence(t[1].detail, 120)}`,
        "20 to 30s: one practical takeaway, then the soft question. Cut tight in CapCut.",
      ],
    },
    {
      hook: "Why we host dinners with no slides and no pitch.",
      outline: [
        "0 to 5s: LemonEdge speaker: 'We spent two minutes welcoming people. Then we just listened.'",
        "5 to 20s: what peers get from an off-the-record room that they do not get at conferences.",
        "20 to 30s: invite finance leaders to raise their hand for the next one.",
      ],
    },
  ];

  const hostFirst = firstName(dinner.hostName || "there");
  const hostQuote = [
    `Hi ${hostFirst},`,
    "",
    `Thank you again for hosting on ${formatDate(dinner.date, "long").replace(/, \d{4}$/, "")}. The room was better for your opening story.`,
    "",
    "We would like to share a short, anonymized post about the themes of the evening, with no guest or firm names. Before anything is published, I would like your approval on one line we could attribute to you, or to 'the evening's host' if you prefer:",
    "",
    `"${t[0].label}. That was the line I heard most around the table, and everyone left with something to try."`,
    "",
    "If you would rather we use a short video clip instead, or leave you out entirely, that is completely fine. Nothing goes live until you say yes.",
    "",
    "With thanks,",
    "Pratham",
  ].join("\n");

  return enforcePackRules({ linkedin, xThread, videoHooks, hostQuote }, forbidden);
}

/* -------------------------------- Follow-ups ------------------------------ */

function personalSendFor(topic: string, g: GuestLite): string {
  const t = topic.toLowerCase();
  let item = "A modest, well-chosen book connected to the conversation, with a short handwritten note";
  if (/\bai\b|automat|technology|controls/.test(t)) item = "A grounded book on AI and decision-making (not a hype title), with a handwritten note on their audit-controls point";
  else if (/\blps?\b|investor|look-through/.test(t)) item = "A thoughtful book on investor relationships or clear financial communication, with a handwritten note";
  else if (/administrator|in-house|oversight/.test(t)) item = "A good book on managing partners and suppliers well, with a handwritten note on their administrator point";
  else if (/hiring|team|talent/.test(t)) item = "A good book on building small, high-performing teams, with a handwritten note";
  else if (/close|quarter|process|days|spreadsheet/.test(t)) item = "A well-reviewed book on operational discipline or process design, with a handwritten note referencing their point on the close";
  else if (/evergreen|wealth|retail/.test(t)) item = "A book on the history of investing or market structure, with a handwritten note about their new vehicle";
  return `${item}. Check ${g.firm}'s gift and entertainment policy first and keep the value modest.`;
}

/** Turn a third-person note into a short, second-person-friendly topic. */
function threadTopic(text: string, phrase: string): string {
  const t = text.toLowerCase();
  const map: [RegExp, string][] = [
    [/anonymi[sz]ed examples|talk|speaking/, "the examples you are gathering for your upcoming talk"],
    [/look-through|lp data|\blps?\b/, "look-through LP reporting"],
    [/administrator|in-house|oversight/, "getting more out of the administrator relationship"],
    [/\bai\b|audit control|controls/, "AI and audit controls in fund accounting"],
    [/sequenc|hiring/, "sequencing the close fix against hiring"],
    [/spreadsheet|linked/, "untangling the spreadsheets behind the close"],
    [/cut-off|business days/, "agreeing data cut-off dates to shorten the close"],
    [/consolidat/, "consolidating administrators"],
    [/what not to report|report/, "deciding what not to report"],
    [/evergreen|nav/, "running an evergreen vehicle day to day"],
  ];
  return map.find(([re]) => re.test(t))?.[1] ?? phrase;
}

export function fallbackFollowUps({ dinner, notes, guests, allGuests }: FollowUpsInput): FollowUpsOutput {
  const parsed = parseNotes(notes);
  const phrase = topicPhrase(dinner.topic, dinner.topicPresetId);
  const clients = allGuests.filter((x) => x.relationship !== "Prospect" && (x.status === "Attended" || x.status === "Accepted"));
  const followSection = parsed.sections.find((s) => /follow/i.test(s.heading));
  return {
    followUps: guests.map((g) => {
      const fn = firstName(g.name).toLowerCase().replace(/[^a-z]/g, "");
      const mentions = (b: string) => {
        const l = b.toLowerCase();
        // Mentioned as the subject at the start of the line, or by firm.
        return new RegExp(`^${fn}\\b`).test(l) || l.includes(g.firm.toLowerCase());
      };
      const lines = [
        ...(followSection?.bullets.filter(mentions) ?? []),
        ...parsed.bullets.filter((b) => mentions(b) && !followSection?.bullets.includes(b)),
      ];
      const raw = lines.map((l) => l.replace(/^[^:]{0,80}:\s*/, "").replace(/\.$/, "")).join("; ");
      let thread = raw || (g.signals?.[0] ? `Signal: ${low(g.signals[0])}` : `Interest in ${phrase}`);
      thread = stripDashes(thread);
      const short = thread.length > 140 ? thread.slice(0, 137).replace(/\s+\S*$/, "") + "..." : thread;
      const topic = threadTopic(`${raw} ${raw ? "" : (g.signals ?? []).join(" ")}`, phrase);
      const role = roomRole(asGuest(g));
      const owner: "Sales" | "Marketing" | "Host" = role === "Prospect" ? "Sales" : role === "Magnet" ? "Host" : "Marketing";
      const named = clients.find((c) => c.id !== g.id && raw.toLowerCase().includes(firstName(c.name).toLowerCase()));
      const closeTopic = /close|spreadsheet|hiring|cut-off/.test(topic);
      const peer = named ?? (closeTopic || !raw ? clients.find((c) => c.id !== g.id && sharedTheme(asGuest(g), asGuest(c))) : undefined);
      let offer: string;
      if (role === "Client") {
        offer = "Thank you for being so open about your own experience; it made the evening. Would you be open to a short, anonymized write-up of how your team tackled this, or to joining a future table as a peer voice?";
      } else if (role === "Magnet") {
        offer = "I would value your view on what the next dinner should tackle, and whether you would consider co-hosting one with us later in the year.";
      } else if (peer) {
        offer = `If it would help, I am happy to introduce you to ${firstName(peer.name)}, who sat at the table and has been through the same thing. A 20-minute peer call, no agenda.`;
      } else if (/talk/.test(topic)) {
        offer = "We are pulling together a few anonymized examples from peers that might be useful for your talk. Happy to send them over if they would help.";
      } else {
        offer = `I have a short, practical note on ${topic} drawn from conversations like this one. Happy to send it over, no strings attached.`;
      }
      const signer = owner === "Host" ? dinner.hostName || "[Host]" : owner === "Sales" ? "[Sales lead]" : "Pratham";
      const salesNote = [
        `Hi ${firstName(g.name)},`,
        "",
        `Thank you for joining us on ${formatDate(dinner.date, "long").replace(/, \d{4}$/, "")}. Our conversation about ${topic} has stayed with me.`,
        "",
        offer,
        "",
        "Best,",
        signer,
      ].join("\n");
      return { guestId: g.id, thread: cap(short), salesNote: stripDashes(salesNote), personalSend: personalSendFor(topic, g), owner };
    }),
  };
}

/* ------------------------------ Search strings ---------------------------- */

export function searchStrings(topic: string, presetId: string | undefined, city: string) {
  const preset = findPreset(topic, presetId);
  const roles = ['"CFO"', '"Chief Financial Officer"', '"COO"', '"Chief Operating Officer"', '"Head of Fund Accounting"', '"Fund Controller"', '"Head of Finance"'];
  const sectors = ['"private equity"', '"fund administration"', '"private markets"', '"private credit"'];
  const terms = (preset?.searchTerms ?? topicPhrase(topic).split(/\s+/).filter((w) => w.length > 4).slice(0, 3)).map((t) => `"${t.replace(/"/g, "")}"`);
  const linkedin = `(${roles.join(" OR ")}) AND (${sectors.join(" OR ")})`;
  const linkedinTopic = terms.length ? `${linkedin} AND (${terms.join(" OR ")})` : linkedin;
  const x = `(${terms.length ? terms.join(" OR ") : '"fund accounting"'}) ("private equity" OR "private markets" OR "fund admin") (CFO OR COO OR "fund accounting") -hiring -job lang:en`;
  return {
    linkedin,
    linkedinTopic,
    x,
    filters: [
      "Function: Finance, Operations",
      "Seniority: CXO, Partner, Vice President, Director",
      "Industry: Venture Capital and Private Equity Principals; Investment Management",
      `Geography: ${city || "New York"} metro area`,
      "Company headcount: 11 to 500",
      "Spotlight: Changed jobs in past 90 days; Posted on LinkedIn in past 30 days",
    ],
  };
}
