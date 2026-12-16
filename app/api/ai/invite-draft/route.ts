import { badRequest, json, readJson, runStructured } from "@/lib/ai-server";
import { inviteDraftSchema, type InviteDraftInput } from "@/lib/ai-contracts";
import { fallbackInviteDrafts } from "@/lib/fallbacks";
import { stripDashes } from "@/lib/content-rules";
import { formatDate, formatTime } from "@/lib/utils";

export const maxDuration = 60;

export async function POST(req: Request) {
  const input = await readJson<InviteDraftInput>(req);
  if (!input?.dinner || !Array.isArray(input.guests)) return badRequest();
  const fb = () => fallbackInviteDrafts(input);
  const d = input.dinner;
  const res = await runStructured({
    feature: "invite-draft",
    schema: inviteDraftSchema,
    fallback: fb,
    prompt: `Draft a short, personal invitation email for each person below, written in the HOST's voice (not LemonEdge's).

Dinner: ${json({ topic: d.topic, date: formatDate(d.date), time: formatTime(d.time), city: d.city, seats: d.seats, host: `${d.hostName}, ${d.hostRole}, ${d.hostFirm}` })}
Peers who have already accepted (you may name 2 or 3 of them, never the recipient): ${json(input.confirmedPeers.map((p) => `${p.name} (${p.title}, ${p.firm})`))}

Rules for every email:
- Under 170 words. Warm, plain, peer to peer. First name greeting.
- Say why this person specifically, using one of their signals.
- Mention the topic, date and city, and that it is about a dozen people.
- Say it is off the record (Chatham House Rule), with no slides and no sales pitch; LemonEdge is organizing and will give a 2-minute welcome, then simply take part.
- Ask for a short reply. Sign off with the host's name and role.
- No product pitch. No em dashes. No emojis.

People: ${json(input.guests.map((g) => ({ guestId: g.id, name: g.name, title: g.title, firm: g.firm, signals: g.signals, relationship: g.relationship })))}

Return guestId (exactly as given), subject and body for each.`,
    transform: (o) => {
      const byId = new Map(o.drafts.map((x) => [x.guestId, x]));
      return {
        drafts: fb().drafts.map((b) => {
          const ai = byId.get(b.guestId);
          return ai ? { guestId: b.guestId, subject: stripDashes(ai.subject), body: stripDashes(ai.body) } : b;
        }),
      };
    },
  });
  return Response.json(res);
}
