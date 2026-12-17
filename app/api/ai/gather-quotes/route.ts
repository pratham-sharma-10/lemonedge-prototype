import { badRequest, json, readJson, runStructured } from "@/lib/ai-server";
import { gatherQuotesSchema, type GatherQuotesInput } from "@/lib/ai-contracts";
import { fallbackGatherQuotes, validateGathered } from "@/lib/voices";
import { stripDashes } from "@/lib/content-rules";

export const maxDuration = 60;

export async function POST(req: Request) {
  const input = await readJson<GatherQuotesInput>(req);
  if (!input || typeof input.replies !== "string" || typeof input.notes !== "string" || !Array.isArray(input.people)) return badRequest();
  const res = await runStructured({
    feature: "gather-quotes",
    schema: gatherQuotesSchema,
    fallback: () => fallbackGatherQuotes(input),
    prompt: `Find quotes we could use in social posts after an off-the-record executive dinner.

Two kinds:
1. Testimonial: what a guest said about the evening itself, found in their thank-you replies or feedback-form answers. Copy their words EXACTLY, character for character, without the surrounding quotation marks. Never improve, shorten or merge them. Skip small talk ("Thanks, talk soon").
2. Insight: a point someone made at the table, found in the "Who said what" part of my notes. Write it as one short, plain sentence. These are always used without a name (Chatham House Rule), so set permission to "Anonymous".

For each testimonial, read what the guest said about how we may use it and set permission:
- "Named": they clearly agreed to be quoted with their name.
- "Anonymous": they asked to stay anonymous, or the form says they may be quoted anonymously.
- "Do not use": they asked us not to share it.
- "Ask first": anything else, including "let me see it first".
Put their own words about permission in permissionNote (or an empty string).

personId: the id of the person from the list below, matched by the name on the reply or in the note. Use an empty string if you are not sure. Never guess.

People: ${json(input.people.map((p) => ({ id: p.id, name: p.name, title: p.title })))}

My notes:
"""
${input.notes.slice(0, 6000)}
"""

Replies and feedback:
"""
${input.replies.slice(0, 8000)}
"""`,
    transform: (o) => {
      const v = validateGathered({ quotes: o.quotes.map((q) => ({ ...q, text: q.kind === "Insight" ? stripDashes(q.text) : q.text })) }, input);
      if (!v.quotes.length) throw new Error("no quotes found");
      return v;
    },
  });
  return Response.json(res);
}
