import "server-only";
import { generateText, Output } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import type { z } from "zod";
import type { AIResponse } from "./ai-contracts";

export const DEFAULT_MODEL = "claude-sonnet-5-5";

export const SYSTEM_PROMPT = `You are a senior field marketer for a private markets fund accounting software company. Audience: CFOs and COOs at private equity firms and fund administrators. They are busy, skeptical of vendors, value privacy and peers. Write in plain, warm, professional English. No hype, no emojis, no em dashes. Never invent facts about real people or real firms. The dinner is off the record: never name guests or firms in public content. The one exception is a credit line the app gives you for a guest who agreed in writing to be quoted by name; use it exactly as given.

Context: the company is LemonEdge. The event is "The Close Table", a recurring, invitation-only dinner for about 12 private markets finance leaders built around one real pain point. It is hosted by a respected client CFO, not by sales. LemonEdge gives a 2-minute welcome and then simply takes part: no slides, no pitch. Chatham House Rule. All people and firms in the data you receive are fictional sample data; use only the facts provided and do not add details about them.`;

export function aiConfig() {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim() || DEFAULT_MODEL;
  return { live: !!apiKey, apiKey, model };
}

/**
 * Run one structured-output call. Falls back to the deterministic template when no key is set,
 * the call fails, times out, or returns something unusable.
 */
export async function runStructured<S extends z.ZodType, T>(opts: {
  feature: string;
  schema: S;
  prompt: string;
  fallback: () => T;
  transform: (out: z.infer<S>) => T;
  timeoutMs?: number;
}): Promise<AIResponse<T>> {
  const { live, apiKey, model } = aiConfig();
  if (!live) return { data: opts.fallback(), source: "template" };
  try {
    const anthropic = createAnthropic({ apiKey });
    const { output } = await generateText({
      model: anthropic(model),
      instructions: SYSTEM_PROMPT,
      prompt: opts.prompt,
      output: Output.object({ schema: opts.schema }),
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(opts.timeoutMs ?? 55_000),
      providerOptions: { anthropic: { effort: "low" } },
    });
    const data = opts.transform(output as z.infer<S>);
    return { data, source: "ai" };
  } catch (err) {
    console.error(`[ai:${opts.feature}] falling back to template:`, err instanceof Error ? err.message : err);
    const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err);
    const notice = /api[- ]?key|401|403|authenticat|permission/i.test(msg)
      ? "The AI key was not accepted, so this is a template draft built from your dinner data. Check ANTHROPIC_API_KEY in your settings."
      : /abort|timeout|timed out/i.test(msg)
        ? "The AI service did not respond in time, so this is a template draft built from your dinner data."
        : "The AI service could not be reached, so this is a template draft built from your dinner data.";
    return { data: opts.fallback(), source: "template", notice };
  }
}

export async function readJson<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

export function badRequest() {
  return Response.json({ error: "Something was missing from that request. Please try again." }, { status: 400 });
}

export const json = (x: unknown) => JSON.stringify(x, null, 1);
