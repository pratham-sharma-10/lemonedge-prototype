"use client";
import type { AIFeature, AIResponse } from "./ai-contracts";
import type { ApprovalStatus, StepId, Workspace } from "./types";
import { updateWorkspace } from "./store";
import { approvedNow, draftApproval, isPreview } from "./utils";

function setApprovalByKey(ws: Workspace, key: string, value: ApprovalStatus) {
  const [kind, id] = key.split(":");
  if (key === "sharpened" && ws.dinner.sharpened) ws.dinner.sharpened.approval = value;
  else if (key === "venueRanking" && ws.venueRanking) ws.venueRanking.approval = value;
  else if (kind === "invite") {
    const g = ws.guests.find((x) => x.id === id);
    if (g?.inviteDraft) g.inviteDraft.approval = value;
  } else if (kind === "brief") {
    const g = ws.guests.find((x) => x.id === id);
    if (g?.brief) g.brief.approval = value;
  } else if (kind === "content" && ws.contentPack) {
    const piece = ws.contentPack[id as "linkedin" | "xThread" | "videoHooks" | "hostQuote"];
    if (piece) piece.approval = value;
  } else if (kind === "social" && ws.socialPosts) {
    const piece = ws.socialPosts[id as "linkedin" | "x" | "carousel"];
    if (piece) piece.approval = value;
  } else if (key === "ask:testimonial" && ws.testimonialAsk) {
    ws.testimonialAsk.approval = value;
  } else if (kind === "followup") {
    const f = ws.followUps.find((x) => x.id === id);
    if (f) f.approval = value;
  }
}

export function approve(key: string) {
  updateWorkspace((ws) => setApprovalByKey(ws, key, approvedNow()));
}

export function unapprove(key: string) {
  updateWorkspace((ws) => setApprovalByKey(ws, key, draftApproval()));
}

export function approveAll(keys: string[]) {
  updateWorkspace((ws) => keys.forEach((k) => setApprovalByKey(ws, k, approvedNow())));
}

export function setStepApproval(step: StepId, approved: boolean) {
  updateWorkspace((ws) => {
    if (approved) ws.dinner.stepApprovals[step] = approvedNow();
    else delete ws.dinner.stepApprovals[step];
  });
}

/**
 * Call an AI route. If the network or route fails, run the same deterministic
 * template in the browser so the user never sees a broken state.
 */
export async function callAI<I, O>(feature: AIFeature, input: I, fallback: (input: I) => O): Promise<AIResponse<O>> {
  if (isPreview()) {
    // Preview build has no server: same template output the app gives without an API key.
    await new Promise((r) => setTimeout(r, 500));
    return { data: fallback(input), source: "template" };
  }
  try {
    const res = await fetch(`/api/ai/${feature}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const json = (await res.json()) as AIResponse<O>;
    if (!json || json.data == null) throw new Error("empty");
    return json;
  } catch {
    return {
      data: fallback(input),
      source: "template",
      notice: "Could not reach the AI service, so this is a template draft built from your dinner data.",
    };
  }
}
