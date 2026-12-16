// Shared request/response contracts for the AI routes. Zod schemas give structured output.
import { z } from "zod";
import type { Dinner, Guest, Venue } from "./types";

export type AIFeature =
  | "sharpen-topic"
  | "rank-venues"
  | "score-guests"
  | "invite-draft"
  | "guest-brief"
  | "content-pack"
  | "follow-ups";

export type DinnerLite = Pick<
  Dinner,
  "name" | "topic" | "topicPresetId" | "date" | "time" | "city" | "seats" | "budget" | "audience" | "hostName" | "hostRole" | "hostFirm"
>;

export type GuestLite = Pick<
  Guest,
  "id" | "name" | "title" | "firm" | "firmType" | "aumBand" | "relationship" | "city" | "signals" | "notes" | "status" | "mixRole"
>;

export interface SharpenInput {
  dinner: DinnerLite;
}
export interface RankVenuesInput {
  dinner: DinnerLite;
  venues: Venue[];
}
export interface ScoreGuestsInput {
  dinner: DinnerLite;
  guests: GuestLite[];
}
export interface InviteDraftInput {
  dinner: DinnerLite;
  guests: GuestLite[];
  confirmedPeers: { id: string; name: string; title: string; firm: string }[];
}
export interface GuestBriefInput {
  dinner: DinnerLite;
  guests: GuestLite[];
}
export interface ContentPackInput {
  dinner: DinnerLite;
  notes: string;
  forbidden: string[];
  attendeeCount: number;
}
export interface FollowUpsInput {
  dinner: DinnerLite;
  notes: string;
  guests: GuestLite[];
  allGuests: GuestLite[];
}

export const sharpenSchema = z.object({
  title: z.string().describe("A sharper, specific dinner title, under 110 characters"),
  questions: z.array(z.string()).describe("Exactly 3 discussion questions for the host"),
  closingQuestion: z.string().describe("The one closing question"),
});
export type SharpenOutput = z.infer<typeof sharpenSchema>;

export const rankVenuesSchema = z.object({
  ranked: z
    .array(
      z.object({
        venueId: z.string(),
        score: z.number().describe("0 to 100"),
        tradeoff: z.string().describe("One line: the main strength and the main tradeoff"),
      }),
    )
    .describe("The top 3 venues, best first"),
});
export type RankVenuesOutput = z.infer<typeof rankVenuesSchema>;

export const scoreGuestsSchema = z.object({
  scores: z.array(
    z.object({
      guestId: z.string(),
      breakdown: z
        .array(z.object({ label: z.string(), points: z.number(), max: z.number() }))
        .describe("The six factors, in the given order, with points not exceeding max"),
      why: z.string().describe("One line on why to invite this person, under 140 characters"),
    }),
  ),
});
export type ScoreGuestsOutput = z.infer<typeof scoreGuestsSchema>;

export const inviteDraftSchema = z.object({
  drafts: z.array(z.object({ guestId: z.string(), subject: z.string(), body: z.string() })),
});
export type InviteDraftOutput = z.infer<typeof inviteDraftSchema>;

export const guestBriefSchema = z.object({
  briefs: z.array(
    z.object({
      guestId: z.string(),
      summary: z.string().describe("Role and firm in one or two sentences"),
      whyTheyMatter: z.string(),
      signals: z.array(z.string()),
      conversationStarter: z.string(),
    }),
  ),
});
export type GuestBriefOutput = z.infer<typeof guestBriefSchema>;

export const contentPackSchema = z.object({
  linkedin: z.string().describe("Company page LinkedIn post, max 1,300 characters, no emojis"),
  xThread: z.array(z.string()).describe("4 to 6 posts, each under 270 characters, without numbering"),
  videoHooks: z
    .array(z.object({ hook: z.string(), outline: z.array(z.string()).describe("Exactly 3 lines") }))
    .describe("Exactly 3 hooks"),
  hostQuote: z.string().describe("A short private note to the host asking them to approve one quote or clip"),
});
export type ContentPackOutput = z.infer<typeof contentPackSchema>;

export const followUpsSchema = z.object({
  followUps: z.array(
    z.object({
      guestId: z.string(),
      thread: z.string().describe("The thread this guest raised, in a few words"),
      salesNote: z.string(),
      personalSend: z.string(),
      owner: z.enum(["Sales", "Marketing", "Host"]),
    }),
  ),
});
export type FollowUpsOutput = z.infer<typeof followUpsSchema>;

export interface AIResponse<T> {
  data: T;
  source: "ai" | "template";
  notice?: string;
}
