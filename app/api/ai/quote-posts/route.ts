import { badRequest, json, readJson, runStructured } from "@/lib/ai-server";
import { quotePostsSchema, type QuotePostsInput } from "@/lib/ai-contracts";
import { fallbackQuotePosts } from "@/lib/voices";
import { sanitizePublic } from "@/lib/content-rules";

export const maxDuration = 60;

export async function POST(req: Request) {
  const input = await readJson<QuotePostsInput>(req);
  if (!input?.dinner || !Array.isArray(input.quotes) || !input.quotes.length) return badRequest();
  const forbidden = Array.isArray(input.forbidden) ? input.forbidden : [];
  const n = input.attendeeCount > 0 ? input.attendeeCount : input.dinner.seats;
  const clean = (s: string) => sanitizePublic(s, forbidden, { noEmoji: true });
  const res = await runStructured({
    feature: "quote-posts",
    schema: quotePostsSchema,
    fallback: () => fallbackQuotePosts(input),
    prompt: `Write social posts for LemonEdge's company page from approved guest quotes after an off-the-record CFO dinner.

Topic: "${input.dinner.topic}". City: ${input.dinner.city}. Finance leaders at the table: ${n}.
Themes from the evening (from my notes): ${json(input.themes)}

Approved quotes. Each has a fixed credit line: use it EXACTLY as given, and quote the text word for word. Do not add names, firms or details that are not in the credit line.
${json(input.quotes.map((q) => ({ kind: q.kind, text: q.text, credit: q.attribution })))}

Testimonials are about the evening itself. Insights are points from the table; present them as "one CFO told us" style lines, never next to a named guest.

Rules: no emojis, no em dashes, no hype words, no product pitch. Warm, plain and specific. Never mention any of these names: ${forbidden.join(", ") || "(none)"}.

Produce:
1. linkedin: max 1,300 characters. Open with a hook, use 2 or 3 of the quotes with their credit lines, one line on what the dinner is (small, off the record, no slides, no pitch), thank the host and guests without naming anyone not in a credit line, and end by inviting finance leaders to message us for a seat at the next one.
2. x: one post under 270 characters built around the single strongest quote and its credit line.
3. carousel: 5 to 7 slides, each under 200 characters: a hook slide, insight slides, one testimonial slide with its credit line, and a final slide inviting people to the next dinner.`,
    transform: (o) => {
      if (!o.linkedin || !o.x || !o.carousel?.length) throw new Error("incomplete posts");
      const linkedin = clean(o.linkedin);
      return {
        linkedin: linkedin.length > 1300 ? linkedin.slice(0, 1296).replace(/\s+\S*$/, "") + "..." : linkedin,
        x: clean(o.x).slice(0, 280),
        carousel: o.carousel.slice(0, 7).map(clean),
      };
    },
  });
  return Response.json(res);
}
