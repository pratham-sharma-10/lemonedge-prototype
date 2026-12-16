import { aiConfig } from "@/lib/ai-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const { live, model } = aiConfig();
  return Response.json({ live, model: live ? model : null });
}
