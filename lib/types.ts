// Core data model for Close Table. All state lives client-side in localStorage.
import type { DinnerCosts, DinnerTargets, Heat, TeamRole } from "./v2";

export type StepId = "plan" | "venue" | "guests" | "seating" | "ops" | "after";

export type StepStatus = "Not started" | "In progress" | "Approved";

/** Every AI output carries one of these. Nothing is "ready to send" until approved. */
export interface ApprovalStatus {
  state: "draft" | "approved";
  approvedAt?: string; // ISO timestamp
  approvedBy?: string;
}

/** Where a generated output came from: the live model or the deterministic template. */
export type OutputSource = "ai" | "template";

export type Audience = "Prospects" | "Existing clients" | "Mixed";

export interface SharpenedTopic {
  title: string;
  questions: string[];
  closingQuestion: string;
  source: OutputSource;
  approval: ApprovalStatus;
}

export interface Dinner {
  id: string;
  volume: number;
  name: string;
  topic: string;
  topicPresetId?: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM (24h)
  city: string;
  seats: number; // total seats at the table: guests (host included) plus LemonEdge attendees
  budget: number; // all in: food, wine, tax, tip, photographer, print
  costs?: Partial<DinnerCosts>;
  targets?: Partial<DinnerTargets>;
  audience: Audience;
  hostName: string;
  hostRole: string;
  hostFirm: string;
  venueId?: string;
  sharpened?: SharpenedTopic;
  stepApprovals: Partial<Record<StepId, ApprovalStatus>>;
  createdAt: string;
}

export type VenueType = "Restaurant private room" | "Members' club" | "Hotel private dining";
export type NoiseLevel = "Quiet" | "Moderate" | "Lively";
export type WineProgram = "Strong" | "Good" | "Basic";
export type PriceBand = "$$" | "$$$" | "$$$$";

export interface Venue {
  id: string;
  name: string;
  type: VenueType;
  neighborhood: string;
  capacity: number;
  minSpend: number;
  noise: NoiseLevel;
  priceBand: PriceBand;
  wine: WineProgram;
  notes: string;
  verified: boolean; // false = "Sample: verify"
}

export interface VenueRanking {
  items: { venueId: string; score: number; tradeoff: string }[];
  source: OutputSource;
  approval: ApprovalStatus;
}

export type FirmType = "PE" | "Fund admin" | "Family office" | "VC";
export type Relationship = "Client" | "Prospect" | "Partner";
export type GuestStatus =
  | "Shortlisted"
  | "Invited"
  | "Accepted"
  | "Declined"
  | "Waitlist"
  | "Attended";
export type MixRole = "Client" | "Prospect" | "Magnet";

export interface ScoreFactor {
  label: string;
  points: number;
  max: number;
}

export interface GuestScore {
  total: number;
  why: string;
  breakdown: ScoreFactor[];
  source: OutputSource;
}

export interface InviteDraft {
  subject: string;
  body: string;
  source: OutputSource;
  approval: ApprovalStatus;
}

export interface GuestBrief {
  summary: string;
  whyTheyMatter: string;
  signals: string[];
  conversationStarter: string;
  source: OutputSource;
  approval: ApprovalStatus;
}

export interface Guest {
  id: string;
  name: string;
  title: string;
  firm: string;
  firmType: FirmType;
  aumBand: string;
  relationship: Relationship;
  city: string;
  signals: string[];
  notes: string;
  status: GuestStatus;
  score?: GuestScore;
  mixRole?: MixRole; // recommended role in the room, set by "recommended mix"
  recommended?: boolean; // in the recommended invite list (~20)
  inviteDraft?: InviteDraft;
  brief?: GuestBrief;
  heat?: Heat; // post-dinner debrief
  engagedWithPost: boolean;
  meetingBooked: boolean;
  pipeline: number; // $ influenced
}

export interface LemonEdgeAttendee {
  id: string; // "le-0", "le-1"
  name: string;
  role: string;
}

/**
 * One seat at the table. `occupant` is "host", a LemonEdge attendee id ("le-0"),
 * a guest id, or null for an empty seat. Position 0 is the head of the table.
 */
export interface Seat {
  position: number;
  occupant: string | null;
}

export interface BudgetLine {
  id: string;
  label: string;
  amount: number;
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface RunOfShowItem {
  id: string;
  time: string;
  label: string;
}

export interface ContentPiece<T> {
  value: T;
  approval: ApprovalStatus;
}

export interface VideoHook {
  hook: string;
  outline: string[];
}

export interface ContentPack {
  linkedin: ContentPiece<string>;
  xThread: ContentPiece<string[]>;
  videoHooks: ContentPiece<VideoHook[]>;
  hostQuote: ContentPiece<string>;
  source: OutputSource;
  generatedAt: string;
}

export type FollowUpOwner = "Sales" | "Marketing" | "Host";

export interface FollowUp {
  id: string;
  guestId: string;
  thread: string;
  salesNote: string;
  personalSend: string;
  owner: FollowUpOwner;
  dueDate: string; // YYYY-MM-DD
  done: boolean;
  source: OutputSource;
  approval: ApprovalStatus;
}

/* ----------------------------- Quotes & posts ----------------------------- */

/**
 * Testimonial: what a guest said about the evening itself (can be named, with written permission).
 * Insight: a point made at the table. Chatham House: always used without a name.
 */
export type QuoteKind = "Testimonial" | "Insight";
export type QuoteOrigin = "Reply" | "Feedback form" | "Notes" | "Added by hand";
export type QuotePermission = "Ask first" | "Named" | "Anonymous" | "Do not use";

export interface VoiceQuote {
  id: string;
  text: string;
  guestId?: string; // a guest id, "host", or undefined when unknown
  kind: QuoteKind;
  origin: QuoteOrigin;
  permission: QuotePermission;
  permissionNote?: string; // the guest's own words about how to use it
  selected: boolean;
}

export interface SocialPosts {
  quoteIds: string[];
  linkedin: ContentPiece<string>;
  x: ContentPiece<string>;
  carousel: ContentPiece<string[]>;
  source: OutputSource;
  generatedAt: string;
}

export interface Results {
  impressions: number;
  reactions: number;
  comments: number;
  reposts: number;
  coHosts?: number; // magnets who agreed to co-host the next dinner
}

/** Everything for one dinner. */
export interface Workspace {
  dinner: Dinner;
  venues: Venue[];
  venueRanking?: VenueRanking;
  guests: Guest[];
  lemonEdgeTeam: LemonEdgeAttendee[];
  seats: Seat[];
  budgetLines: BudgetLine[];
  checklist: ChecklistItem[];
  runOfShow: RunOfShowItem[];
  notes: string;
  contentPack?: ContentPack;
  replies?: string; // pasted thank-you replies and feedback-form answers
  quotes?: VoiceQuote[];
  socialPosts?: SocialPosts;
  testimonialAsk?: ContentPiece<string>;
  followUps: FollowUp[];
  results: Results;
  team?: TeamRole[];
}

export interface AppState {
  version: number;
  activeId: string;
  workspaces: Record<string, Workspace>;
  order: string[];
}
