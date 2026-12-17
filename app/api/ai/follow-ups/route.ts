import { badRequest, json, readJson, runStructured } from "@/lib/ai-server";
import { followUpsSchema, type FollowUpsInput } from "@/lib/ai-contracts";
import { fallbackFollowUps } from "@/lib/fallbacks";
import { stripDashes } from "@/lib/content-rules";

export const maxDuration = 60;

export async function POST(req: Request) {
  const input = await readJson<FollowUpsInput>(req);
  if (!input?.dinner || !Array.isArray(input.guests)) return badRequest();
  const fb = () => fallbackFollowUps(input);
  const res = await runStructured({
    feature: "follow-ups",
    schema: followUpsSchema,
    fallback: fb,
    prompt: `Draft a follow-up plan for each attendee of the dinner.

Dinner topic: "${input.dinner.topic}". Host: ${input.dinner.hostName}, ${input.dinner.hostRole}. Date: ${input.dinner.date}.

For each attendee return:
- thread: the thread they raised at dinner, in a few words, taken from my notes (or from their signals if the notes do not mention them).
- salesNote: a short email (under 110 words) that references that thread and offers something genuinely useful: a short guide, an introduction to a peer who was at the table, or a peer call. Never "can we demo?" and no product pitch. Sign as "[Sales lead]" for prospects, "Pratham" for clients and partners, or the host's name for magnets.
- personalSend: one thoughtful, modest item tied to the conversation (for example a relevant book with a handwritten note; describe the kind of book rather than inventing a title), plus a reminder to check that guest's firm gift and entertainment policy.
- owner: "Sales" for prospects, "Marketing" for clients and partners, "Host" for magnets.

No em dashes, no emojis. Use only what is in the notes and data.

Attendees: ${json(input.guests.map((g) => ({ guestId: g.id, name: g.name, title: g.title, firm: g.firm, relationship: g.relationship, roleInRoom: g.mixRole, signals: g.signals })))}
Other guests at the table who could be introduced (clients and partners): ${json(input.allGuests.filter((g) => g.relationship !== "Prospect" && (g.status === "Attended" || g.status === "Accepted")).map((g) => `${g.name}, ${g.title}, ${g.firm}`))}

My private notes:
"""
${input.notes.slice(0, 8000)}
"""`,
    transform: (o) => {
      const byId = new Map(o.followUps.map((x) => [x.guestId, x]));
      return {
        followUps: fb().followUps.map((b) => {
          const ai = byId.get(b.guestId);
          return ai
            ? { guestId: b.guestId, thread: stripDashes(ai.thread), salesNote: stripDashes(ai.salesNote), personalSend: stripDashes(ai.personalSend), owner: ai.owner }
            : b;
        }),
      };
    },
  });
  return Response.json(res);
}
