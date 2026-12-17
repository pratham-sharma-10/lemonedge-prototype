import type { Workspace } from "./types";
import { toCsv } from "./csv";
import { formatDate, formatTime, formatTimestamp, money } from "./utils";

export function guestListCsv(ws: Workspace): string {
  const header = ["name", "title", "firm", "firm_type", "aum_band", "relationship", "city", "signals", "notes", "status", "fit_score", "why_invite", "mix_role", "recommended", "meeting_booked", "pipeline_usd", "engaged_with_post"];
  const rows = ws.guests.map((g) => [
    g.name,
    g.title,
    g.firm,
    g.firmType,
    g.aumBand,
    g.relationship,
    g.city,
    g.signals.join("; "),
    g.notes,
    g.status,
    g.score?.total ?? "",
    g.score?.why ?? "",
    g.mixRole ?? "",
    g.recommended ? "yes" : "no",
    g.meetingBooked ? "yes" : "no",
    g.pipeline || 0,
    g.engagedWithPost ? "yes" : "no",
  ]);
  return toCsv([header, ...rows]);
}

const status = (a?: { state: string; approvedAt?: string }) => (a?.state === "approved" ? `Approved by Pratham, ${formatTimestamp(a.approvedAt)}` : "Draft, not approved");

export function contentPackMarkdown(ws: Workspace): string {
  const d = ws.dinner;
  const lines: string[] = [];
  lines.push(`# ${d.name}: content pack`);
  lines.push("");
  lines.push(`Topic: ${d.topic}  `);
  lines.push(`Date: ${formatDate(d.date)}, ${formatTime(d.time)}, ${d.city}  `);
  lines.push(`Host: ${d.hostName}, ${d.hostRole}`);
  lines.push("");
  lines.push("> Off the record. Public content below is anonymized. Nothing is ready to send until approved.");
  lines.push("");
  if (d.sharpened) {
    lines.push(`## Sharpened topic (${status(d.sharpened.approval)})`, "", `**${d.sharpened.title}**`, "");
    d.sharpened.questions.forEach((q, i) => lines.push(`${i + 1}. ${q}`));
    lines.push("", `Closing question: ${d.sharpened.closingQuestion}`, "");
  }
  const c = ws.contentPack;
  if (!c) {
    lines.push("_No content generated yet. Add notes in Step 6 and click Generate._", "");
  } else {
    lines.push(`## LinkedIn post (${status(c.linkedin.approval)})`, "", c.linkedin.value, "");
    lines.push(`## X thread (${status(c.xThread.approval)})`, "");
    c.xThread.value.forEach((p) => lines.push(p, ""));
    lines.push(`## Video hooks (${status(c.videoHooks.approval)})`, "");
    c.videoHooks.value.forEach((v, i) => {
      lines.push(`### Hook ${i + 1}: ${v.hook}`, "");
      v.outline.forEach((o) => lines.push(`- ${o}`));
      lines.push("");
    });
    lines.push(`## Host quote request (${status(c.hostQuote.approval)})`, "", c.hostQuote.value, "");
  }
  const quotes = ws.quotes ?? [];
  if (quotes.length) {
    lines.push("## Quote bank", "");
    for (const q of quotes) lines.push(`- (${q.kind}, ${q.permission}${q.origin ? `, from ${q.origin.toLowerCase()}` : ""}) ${q.text}`);
    lines.push("");
  }
  const sp = ws.socialPosts;
  if (sp) {
    lines.push(`## Quote post: LinkedIn (${status(sp.linkedin.approval)})`, "", sp.linkedin.value, "");
    lines.push(`## Quote post: X (${status(sp.x.approval)})`, "", sp.x.value, "");
    lines.push(`## Quote post: carousel (${status(sp.carousel.approval)})`, "");
    sp.carousel.value.forEach((c, i) => lines.push(`${i + 1}. ${c.replace(/\n/g, " / ")}`));
    lines.push("");
  }
  if (ws.followUps.length) {
    lines.push("## Follow-ups", "");
    for (const f of ws.followUps) {
      const g = ws.guests.find((x) => x.id === f.guestId);
      lines.push(`### ${g?.name ?? "Guest"}, ${g?.firm ?? ""} (${f.owner}, due ${formatDate(f.dueDate, "short")}, ${status(f.approval)}${f.done ? ", done" : ""})`, "");
      lines.push(`Thread: ${f.thread}`, "", "```", f.salesNote, "```", "", `Personal send: ${f.personalSend}`, "");
    }
  }
  const total = ws.budgetLines.reduce((a, b) => a + b.amount, 0);
  lines.push("## Budget", "", `Spent ${money(total)} of ${money(d.budget)}.`, "");
  lines.push("---", "", "_A personal concept by Pratham Sharma. Not an official LemonEdge product. All guests, firms and venues are sample data._");
  return lines.join("\n");
}
