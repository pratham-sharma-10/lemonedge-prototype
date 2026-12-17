import { badRequest, json, readJson, runStructured } from "@/lib/ai-server";
import { guestBriefSchema, type GuestBriefInput } from "@/lib/ai-contracts";
import { fallbackGuestBriefs } from "@/lib/fallbacks";
import { stripDashes } from "@/lib/content-rules";

export const maxDuration = 60;

export async function POST(req: Request) {
  const input = await readJson<GuestBriefInput>(req);
  if (!input?.dinner || !Array.isArray(input.guests)) return badRequest();
  const fb = () => fallbackGuestBriefs(input);
  const res = await runStructured({
    feature: "guest-brief",
    schema: guestBriefSchema,
    fallback: fb,
    prompt: `Write a one-page brief for each accepted guest, for LemonEdge attendees to read before the dinner.

Dinner topic: "${input.dinner.topic}". Host: ${input.dinner.hostName}, ${input.dinner.hostRole}.

Use ONLY the data provided below (from the CRM). Do not add facts, employers, numbers or biography that are not given. For each guest:
- summary: role and firm in one or two sentences.
- whyTheyMatter: why they matter tonight given their relationship (Client, Prospect, Partner) and role in the room (Magnet, Client, Prospect). Remind the reader this is a conversation, not a pitch.
- signals: the signals as given.
- conversationStarter: one natural, non-salesy question that connects their signals to the topic.

Guests: ${json(input.guests.map((g) => ({ guestId: g.id, name: g.name, title: g.title, firm: g.firm, firmType: g.firmType, aumBand: g.aumBand, relationship: g.relationship, roleInRoom: g.mixRole, signals: g.signals, notes: g.notes })))}`,
    transform: (o) => {
      const byId = new Map(o.briefs.map((x) => [x.guestId, x]));
      return {
        briefs: fb().briefs.map((b) => {
          const ai = byId.get(b.guestId);
          return ai
            ? { guestId: b.guestId, summary: stripDashes(ai.summary), whyTheyMatter: stripDashes(ai.whyTheyMatter), signals: b.signals, conversationStarter: stripDashes(ai.conversationStarter) }
            : b;
        }),
      };
    },
  });
  return Response.json(res);
}
