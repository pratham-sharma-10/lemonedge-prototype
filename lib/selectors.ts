import type { ApprovalStatus, StepId, StepStatus, Workspace } from "./types";
import { HOST, isLE } from "./seating";

export const STEPS: { id: StepId; label: string; href: string; short: string }[] = [
  { id: "plan", label: "Plan", href: "/plan", short: "Plan" },
  { id: "venue", label: "Venue", href: "/venue", short: "Venue" },
  { id: "guests", label: "Guests", href: "/guests", short: "Guests" },
  { id: "seating", label: "Seating", href: "/seating", short: "Seating" },
  { id: "ops", label: "Event ops", href: "/ops", short: "Ops" },
  { id: "after", label: "After the dinner", href: "/after", short: "After" },
];

export function stepHasData(ws: Workspace, step: StepId): boolean {
  switch (step) {
    case "plan":
      return !!(ws.dinner.topic && ws.dinner.date);
    case "venue":
      return !!ws.dinner.venueId || !!ws.venueRanking;
    case "guests":
      return ws.guests.length > 0;
    case "seating":
      return ws.seats.some((s) => s.occupant && s.occupant !== HOST && !isLE(s.occupant));
    case "ops":
      return ws.budgetLines.some((b) => b.amount > 0) || ws.checklist.some((c) => c.done);
    case "after":
      return !!ws.notes.trim() || !!ws.contentPack || ws.followUps.length > 0;
  }
}

export function stepStatus(ws: Workspace, step: StepId): StepStatus {
  if (ws.dinner.stepApprovals[step]?.state === "approved") return "Approved";
  return stepHasData(ws, step) ? "In progress" : "Not started";
}

export function metrics(ws: Workspace) {
  const g = ws.guests;
  const invited = g.filter((x) => x.status !== "Shortlisted").length;
  const accepted = g.filter((x) => x.status === "Accepted" || x.status === "Attended").length;
  const attended = g.filter((x) => x.status === "Attended").length;
  const declined = g.filter((x) => x.status === "Declined").length;
  const waitlist = g.filter((x) => x.status === "Waitlist").length;
  const meetings = g.filter((x) => x.meetingBooked).length;
  const pipeline = g.reduce((a, x) => a + (Number(x.pipeline) || 0), 0);
  const budgetUsed = ws.budgetLines.reduce((a, b) => a + (Number(b.amount) || 0), 0);
  const seatsFilled = ws.seats.filter((s) => s.occupant).length;
  const guestsSeated = ws.seats.filter((s) => s.occupant && s.occupant !== HOST && !isLE(s.occupant)).length;
  return {
    invited,
    accepted,
    attended,
    declined,
    waitlist,
    meetings,
    pipeline,
    budgetUsed,
    budget: ws.dinner.budget,
    seats: ws.dinner.seats,
    seatsFilled,
    guestsSeated,
    acceptanceRate: invited ? accepted / invited : 0,
    showRate: accepted ? attended / accepted : 0,
    costPerSeat: ws.dinner.seats ? budgetUsed / ws.dinner.seats : 0,
    costPerMeeting: meetings ? budgetUsed / meetings : 0,
    engagement: ws.results.reactions + ws.results.comments + ws.results.reposts,
  };
}

export interface PendingApproval {
  key: string;
  label: string;
  detail: string;
  href: string;
}

const isDraft = (a?: ApprovalStatus) => !!a && a.state === "draft";

export function pendingApprovals(ws: Workspace): PendingApproval[] {
  const out: PendingApproval[] = [];
  if (isDraft(ws.dinner.sharpened?.approval)) out.push({ key: "sharpened", label: "Sharpened topic", detail: ws.dinner.sharpened!.title, href: "/plan" });
  if (isDraft(ws.venueRanking?.approval)) out.push({ key: "venueRanking", label: "Venue ranking", detail: "Top 3 venues for this dinner", href: "/venue" });
  for (const g of ws.guests) {
    if (isDraft(g.inviteDraft?.approval)) out.push({ key: `invite:${g.id}`, label: `Invite: ${g.name}`, detail: g.inviteDraft!.subject, href: "/guests#invites" });
  }
  for (const g of ws.guests) {
    if (isDraft(g.brief?.approval)) out.push({ key: `brief:${g.id}`, label: `One-pager: ${g.name}`, detail: `${g.title}, ${g.firm}`, href: "/ops#briefs" });
  }
  if (ws.contentPack) {
    const c = ws.contentPack;
    if (isDraft(c.linkedin.approval)) out.push({ key: "content:linkedin", label: "LinkedIn post", detail: c.linkedin.value.split("\n")[0], href: "/after" });
    if (isDraft(c.xThread.approval)) out.push({ key: "content:xThread", label: "X thread", detail: `${c.xThread.value.length} posts`, href: "/after" });
    if (isDraft(c.videoHooks.approval)) out.push({ key: "content:videoHooks", label: "Video hooks", detail: `${c.videoHooks.value.length} hooks`, href: "/after" });
    if (isDraft(c.hostQuote.approval)) out.push({ key: "content:hostQuote", label: "Host quote request", detail: "Note to the host", href: "/after" });
  }
  if (ws.socialPosts) {
    const s = ws.socialPosts;
    if (isDraft(s.linkedin.approval)) out.push({ key: "social:linkedin", label: "Quote post: LinkedIn", detail: s.linkedin.value.split("\n")[0], href: "/after?tab=voices" });
    if (isDraft(s.x.approval)) out.push({ key: "social:x", label: "Quote post: X", detail: s.x.value.slice(0, 90), href: "/after?tab=voices" });
    if (isDraft(s.carousel.approval)) out.push({ key: "social:carousel", label: "Quote post: carousel", detail: `${s.carousel.value.length} slides`, href: "/after?tab=voices" });
  }
  if (isDraft(ws.testimonialAsk?.approval)) out.push({ key: "ask:testimonial", label: "Testimonial request email", detail: "Asks attendees for a line about the evening", href: "/after?tab=voices" });
  for (const f of ws.followUps) {
    if (isDraft(f.approval)) {
      const g = ws.guests.find((x) => x.id === f.guestId);
      out.push({ key: `followup:${f.id}`, label: `Follow-up: ${g?.name ?? "Guest"}`, detail: f.thread, href: "/after?tab=followups" });
    }
  }
  return out;
}
