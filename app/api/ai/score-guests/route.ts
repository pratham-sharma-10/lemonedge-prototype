import { badRequest, json, readJson, runStructured } from "@/lib/ai-server";
import { scoreGuestsSchema, type ScoreGuestsInput } from "@/lib/ai-contracts";
import { fallbackScoreGuests } from "@/lib/fallbacks";
import { FACTOR_LABELS, FACTOR_MAX } from "@/lib/scoring";
import { stripDashes } from "@/lib/content-rules";

export const maxDuration = 60;

const FACTORS = [
  { key: "seniority", label: FACTOR_LABELS.seniority, max: FACTOR_MAX.seniority },
  { key: "firmType", label: FACTOR_LABELS.firmType, max: FACTOR_MAX.firmType },
  { key: "aum", label: FACTOR_LABELS.aum, max: FACTOR_MAX.aum },
  { key: "signals", label: FACTOR_LABELS.signals, max: FACTOR_MAX.signals },
  { key: "topic", label: FACTOR_LABELS.topic, max: FACTOR_MAX.topic },
  { key: "relationship", label: FACTOR_LABELS.relationship, max: FACTOR_MAX.relationship },
];

export async function POST(req: Request) {
  const input = await readJson<ScoreGuestsInput>(req);
  if (!input?.dinner || !Array.isArray(input.guests)) return badRequest();
  const fb = () => fallbackScoreGuests(input);
  const res = await runStructured({
    feature: "score-guests",
    schema: scoreGuestsSchema,
    fallback: fb,
    prompt: `Score each person 0 to 100 for fit with this dinner, using six factors.

Dinner topic: "${input.dinner.topic}". Audience: ${input.dinner.audience}. City: ${input.dinner.city}.

Factors, in this exact order, with maximum points:
${FACTORS.map((f) => `- ${f.label} (max ${f.max})`).join("\n")}

Guidance: CFOs, COOs and founding or managing partners score highest on seniority. Private equity firms and fund administrators are the core segment. Strong, timely signals (a recent fund close, a new CFO, hiring fund accountants, speaking on the topic, reviewing their administrator, launching an evergreen vehicle) score higher. Topic relevance is how directly their signals and notes connect to the topic. Happy clients score well on relationship because they make the room credible.

For each person return guestId (exactly as given), the six factors with label, points and max, and a one-line "why invite" under 140 characters that cites their strongest signal. Use only the facts given.

People: ${json(input.guests.map((g) => ({ guestId: g.id, title: g.title, firm: g.firm, firmType: g.firmType, aumBand: g.aumBand, relationship: g.relationship, city: g.city, signals: g.signals, notes: g.notes })))}`,
    transform: (o) => {
      const byId = new Map(o.scores.map((s) => [s.guestId, s]));
      const base = fb();
      const scores = base.scores.map((b) => {
        const ai = byId.get(b.guestId);
        if (!ai) return b;
        const breakdown = FACTORS.map((f, i) => {
          const match = ai.breakdown.find((x) => x.label.toLowerCase() === f.label.toLowerCase()) ?? ai.breakdown[i];
          const pts = Math.round(Number(match?.points ?? 0));
          return { label: f.label, max: f.max, points: Math.max(0, Math.min(f.max, Number.isFinite(pts) ? pts : 0)) };
        });
        return { guestId: b.guestId, breakdown, why: stripDashes(ai.why) };
      });
      return { scores };
    },
  });
  return Response.json(res);
}
