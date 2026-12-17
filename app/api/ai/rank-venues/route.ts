import { badRequest, json, readJson, runStructured } from "@/lib/ai-server";
import { rankVenuesSchema, type RankVenuesInput } from "@/lib/ai-contracts";
import { fallbackRankVenues } from "@/lib/fallbacks";
import { stripDashes } from "@/lib/content-rules";

export const maxDuration = 60;

export async function POST(req: Request) {
  const input = await readJson<RankVenuesInput>(req);
  if (!input?.dinner || !Array.isArray(input.venues)) return badRequest();
  const ids = new Set(input.venues.map((v) => v.id));
  const res = await runStructured({
    feature: "rank-venues",
    schema: rankVenuesSchema,
    fallback: () => fallbackRankVenues(input),
    prompt: `Rank these venues for an executive dinner and return the top 3.

Dinner: ${json({ seats: input.dinner.seats, budget: input.dinner.budget, city: input.dinner.city })}

Criteria, in order of weight: fits the seat count without feeling empty; the all-in cost (minimum spend plus 8.875% NYC tax, 20% tip, a $500 photographer and $54 print) fits inside the all-in budget; quiet enough for one table-wide conversation; near Midtown or Hudson Yards offices; strength of the wine program (these guests notice the wine list).

Use only the facts given. These are sample venues; do not add details about them.

Venues: ${json(input.venues.map((v) => ({ venueId: v.id, name: v.name, type: v.type, neighborhood: v.neighborhood, capacity: v.capacity, minSpend: v.minSpend, noise: v.noise, priceBand: v.priceBand, wine: v.wine, myNotes: v.notes })))}

For each of the top 3: venueId (exactly as given), score 0 to 100, and one line naming the main strength and the main tradeoff.`,
    transform: (o) => {
      const ranked = o.ranked
        .filter((r) => ids.has(r.venueId))
        .slice(0, 3)
        .map((r) => ({ venueId: r.venueId, score: Math.max(0, Math.min(100, Math.round(r.score))), tradeoff: stripDashes(r.tradeoff) }));
      if (!ranked.length) throw new Error("no valid venues returned");
      return { ranked };
    },
  });
  return Response.json(res);
}
