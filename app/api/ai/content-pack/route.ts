import { badRequest, readJson, runStructured } from "@/lib/ai-server";
import { contentPackSchema, type ContentPackInput } from "@/lib/ai-contracts";
import { fallbackContentPack } from "@/lib/fallbacks";
import { enforcePackRules } from "@/lib/content-rules";

export const maxDuration = 60;

export async function POST(req: Request) {
  const input = await readJson<ContentPackInput>(req);
  if (!input?.dinner || typeof input.notes !== "string") return badRequest();
  const forbidden = Array.isArray(input.forbidden) ? input.forbidden : [];
  const n = input.attendeeCount > 0 ? input.attendeeCount : input.dinner.seats;
  const res = await runStructured({
    feature: "content-pack",
    schema: contentPackSchema,
    fallback: () => fallbackContentPack(input),
    prompt: `Turn my private post-dinner notes into a content pack. The dinner was off the record (Chatham House Rule). The notes are my own memory; nothing was recorded.

Topic: "${input.dinner.topic}". City: ${input.dinner.city}. Number of finance leaders at the table: ${n}.

HARD RULES for all public content (LinkedIn, X, video):
- Never include any guest name, host name or firm name. Never include numbers that could identify a firm (fund sizes, fund numbers, exact AUM).
- Do not attribute any point to a specific person; say "one CFO" or "several leaders" at most.
- No emojis. No em dashes. No hype words. Professional and warm.
- These names are forbidden: ${forbidden.join(", ") || "(none)"}

Produce:
1. linkedin: a company page post, max 1,300 characters. First line is a strong hook in the form "3 things ${n} private markets CFOs told us about [topic]". Then the three themes as short numbered points in plain language, a one-line takeaway, thanks to the host and guests (unnamed), and end with a soft question to the reader.
2. xThread: 4 to 6 posts, each under 260 characters, no numbering (I add it), no hashtags beyond one at most.
3. videoHooks: exactly 3. Each is a one-line hook plus a 3-line outline for a 20 to 30 second clip of the host or a LemonEdge speaker, to be cut in CapCut.
4. hostQuote: a short private note to the host (first name) asking them to approve one suggested quote or clip before anything is published, offering anonymous attribution or leaving them out, signed "Pratham".

My notes:
"""
${input.notes.slice(0, 8000)}
"""`,
    transform: (o) => {
      if (!o.linkedin || !o.xThread?.length) throw new Error("incomplete content pack");
      return enforcePackRules(
        {
          linkedin: o.linkedin,
          xThread: o.xThread,
          videoHooks: o.videoHooks.slice(0, 3).map((v) => ({ hook: v.hook, outline: v.outline.slice(0, 3) })),
          hostQuote: o.hostQuote,
        },
        forbidden,
      );
    },
  });
  return Response.json(res);
}
