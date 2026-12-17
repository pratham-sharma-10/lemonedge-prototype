import { badRequest, json, readJson, runStructured } from "@/lib/ai-server";
import { sharpenSchema, type SharpenInput } from "@/lib/ai-contracts";
import { fallbackSharpen } from "@/lib/fallbacks";
import { CLOSING_QUESTION } from "@/lib/presets";
import { stripDashes } from "@/lib/content-rules";

export const maxDuration = 60;

export async function POST(req: Request) {
  const input = await readJson<SharpenInput>(req);
  if (!input?.dinner) return badRequest();
  const { dinner } = input;
  const res = await runStructured({
    feature: "sharpen-topic",
    schema: sharpenSchema,
    fallback: () => fallbackSharpen(input),
    prompt: `Sharpen the topic for this dinner so a busy CFO would want to say yes.

Dinner: ${json({ topic: dinner.topic, audience: dinner.audience, city: dinner.city, host: `${dinner.hostRole} (a client CFO)` })}

Return:
- title: a sharper, specific title (under 110 characters). Concrete, peer-to-peer, no buzzwords.
- questions: exactly 3 open discussion questions the host can ask to keep one conversation going around the table. Each invites people to share experience, not opinions about vendors.
- closingQuestion: exactly "${CLOSING_QUESTION}"`,
    transform: (o) => ({
      title: stripDashes(o.title),
      questions: o.questions.slice(0, 3).map(stripDashes),
      closingQuestion: CLOSING_QUESTION,
    }),
  });
  return Response.json(res);
}
