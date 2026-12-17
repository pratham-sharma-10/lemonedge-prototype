// Topic presets, with the deterministic material used in demo mode.

export interface TopicPreset {
  id: string;
  label: string;
  keywords: string[]; // used for topic relevance scoring and search strings
  searchTerms: string[]; // phrases for Boolean search strings
  sharpTitle: string;
  questions: string[];
  theme: string; // short noun phrase for content, e.g. "the quarter-end close"
}

export const CLOSING_QUESTION =
  "What's the one thing you'd change about how your firm handles this?";

export const TOPIC_PRESETS: TopicPreset[] = [
  {
    id: "close",
    label: "Getting quarter-end close from weeks to days",
    keywords: ["close", "quarter", "reporting", "spreadsheet", "fund accounting", "controller", "hiring", "fund accountant", "automation", "audit"],
    searchTerms: ["quarter-end close", "fund accounting", "financial close", "fund reporting"],
    sharpTitle: "The 10-day close: what actually stands between your team and a faster quarter-end",
    questions: [
      "Where do the days really go in your close today: waiting on data, reconciling it, or reviewing it?",
      "What did you stop doing, or stop doing in spreadsheets, that made the biggest difference?",
      "How do you speed up the close without your auditors or LPs losing confidence in the numbers?",
    ],
    theme: "getting the quarter-end close from weeks to days",
  },
  {
    id: "evergreen",
    label: "Running evergreen and retail fund products on closed-end back offices",
    keywords: ["evergreen", "retail", "semi-liquid", "nav", "wealth", "vehicle", "launch", "daily", "monthly"],
    searchTerms: ["evergreen fund", "semi-liquid", "private wealth", "NAV"],
    sharpTitle: "Monthly NAV on a quarterly back office: how firms are really running evergreen funds",
    questions: [
      "What broke first when you moved from quarterly to monthly or more frequent NAVs?",
      "Which parts of the evergreen workload did you build in-house, and which did you hand to an administrator?",
      "What would you tell a peer who is launching their first semi-liquid vehicle next year?",
    ],
    theme: "running evergreen funds on back offices built for closed-end",
  },
  {
    id: "lp",
    label: "What LPs are demanding in reporting right now",
    keywords: ["lp", "reporting", "ilpa", "transparency", "fees", "investor", "data", "template", "portal"],
    searchTerms: ["LP reporting", "investor reporting", "ILPA", "fund reporting"],
    sharpTitle: "Faster, deeper, cheaper: what LPs are really asking for in reporting this year",
    questions: [
      "Which LP request in the last twelve months surprised you the most?",
      "Where are you drawing the line between what LPs ask for and what your team can deliver well?",
      "How are you keeping reporting costs down while the level of detail keeps going up?",
    ],
    theme: "what LPs are demanding in reporting",
  },
  {
    id: "ai",
    label: "Using AI in fund operations without adding audit risk",
    keywords: ["ai", "automation", "audit", "controls", "risk", "data", "technology", "governance"],
    searchTerms: ["AI fund operations", "finance automation", "audit controls", "fund accounting technology"],
    sharpTitle: "AI in the back office: where it saves real hours and where auditors still want a human",
    questions: [
      "Where has AI actually saved your team time this year, and where has it created extra review work?",
      "What controls did you put in place before letting AI near anything an auditor will see?",
      "Which task would you never hand to AI, and why?",
    ],
    theme: "using AI in fund operations without adding audit risk",
  },
  {
    id: "admin",
    label: "Working well with your fund administrator",
    keywords: ["administrator", "fund admin", "outsourc", "shadow", "service", "partner", "oversight"],
    searchTerms: ["fund administrator", "fund administration", "shadow accounting", "outsourced fund accounting"],
    sharpTitle: "Partner or vendor? What the best GP and fund administrator relationships do differently",
    questions: [
      "What do you still shadow in-house, and is that a trust problem or a data problem?",
      "What's the single change that most improved your relationship with your administrator?",
      "How do you measure whether your administrator is getting better or worse over time?",
    ],
    theme: "working well with your fund administrator",
  },
];

export function findPreset(topic: string, presetId?: string): TopicPreset | undefined {
  if (presetId) {
    const byId = TOPIC_PRESETS.find((p) => p.id === presetId);
    if (byId && byId.label === topic) return byId;
  }
  return TOPIC_PRESETS.find((p) => p.label.toLowerCase() === (topic || "").trim().toLowerCase());
}

/** Keywords for a free-text topic: preset keywords or the meaningful words in the topic. */
export function topicKeywords(topic: string, presetId?: string): string[] {
  const preset = findPreset(topic, presetId);
  if (preset) return preset.keywords;
  const stop = new Set(["the", "and", "for", "with", "your", "from", "into", "what", "how", "are", "right", "now", "without", "using", "getting", "running", "working", "well", "on", "in", "of", "to", "a", "an", "is", "it", "our", "their"]);
  return (topic || "")
    .toLowerCase()
    .split(/[^a-z0-9-]+/)
    .filter((w) => w.length > 2 && !stop.has(w));
}

/** Lowercase short phrase for use inside sentences. */
export function topicPhrase(topic: string, presetId?: string): string {
  const preset = findPreset(topic, presetId);
  if (preset) return preset.theme;
  const t = (topic || "the topic").trim().replace(/[.?!]+$/, "");
  return t.charAt(0).toLowerCase() + t.slice(1);
}
