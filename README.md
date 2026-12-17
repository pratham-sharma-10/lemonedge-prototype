# Close Table

**Plan the room. Fill the next one.**

Close Table is an AI dinner planner and dinner-to-content engine for executive dinners with private markets finance leaders. It takes one dinner from plan to pipeline: topic, venue, guest list, seating, logistics, then a content pack, follow-ups and the next invite list.

The rule everywhere: **AI drafts, a human approves.** Nothing is marked ready to send until it is approved ("Approved by Pratham" with a timestamp). Nothing is ever sent from the app. "Send" buttons only copy text or change a status.

> A personal concept by Pratham Sharma. Not an official LemonEdge product. All guests, firms and venues are sample data.

---

## 60-second demo script

The app opens on a pre-loaded sample: *The Close Table, Vol. 1: Getting quarter-end close from weeks to days*. Thursday 22 April 2027, 7:00pm, New York, 12 seats, $9,000, hosted by a client CFO. No typing needed.

1. **Overview (10s).** "One dinner, six steps. The black strip up top is the point: $8.8K spent, 4 meetings, $690K pipeline, 78x per dollar. The header shows 7 follow-ups the AI drafted, waiting for my approval."
2. **Guests (15s).** "Every guest gets a fit score out of 100 with the reason. Click a score for the breakdown. The recommended mix is 2 to 3 happy clients, 6 to 7 prospects and 1 to 2 magnets. Invite about 20 to seat 12. Invites are drafted in the host's voice, and nothing goes out until I approve it."
3. **Seating (10s).** "Auto-seat follows the rules: host at the head, magnets beside the host, every prospect next to a happy client, LemonEdge spread out, never two people from the same firm side by side. Click any seat for *why here*. Drag to swap."
4. **After the dinner (15s).** "The dinner is off the record, so these are my own notes. One click: LinkedIn post, X thread, three video hooks and a quote request for the host. No guest or firm names, checked in code. Then a follow-up per attendee, owned by Sales, Marketing or the host, offering a guide or an intro, never a demo."
   **Quotes & posts (+15s).** "Guests reply after the dinner. I paste their replies, click *Gather quotes*, and every quotable line lands in a bank with the guest's own permission next to it: named, anonymous, ask first, or do not use. Points from my notes come in as table insights that are never named. I pick quotes and get a LinkedIn post, an X post, a carousel and quote cards. If a named guest would sit next to their own table insight, approval is blocked."
5. **Results (10s).** "Invited to accepted to attended to meetings. $2,200 per meeting. And the people who declined or engaged with the post become the next invite list: *Start next dinner with these*."

Change the guests or budget on Plan and every step recalculates. *Reset sample* on the case study page restores the sample.

---

## Run it locally

Needs Node.js 20.9 or later.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000. Without an API key the app runs in **demo mode** (badge: "AI: demo mode") using deterministic templates, so the whole demo works offline.

To use live AI, create `.env.local` from the example and add your key:

```bash
cp .env.example .env.local
```

Production check:

```bash
npm run build && npm start
```

## Environment variables

| Name | Required | What it does |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | No | Turns on live AI (badge: "AI: live"). Without it every AI button uses a template draft. |
| `AI_MODEL` | No | Model id to use. Defaults to the current Claude Sonnet model set in `lib/ai-server.ts`. |

If a live call fails (bad key, timeout, network), the route falls back to the template for that feature and shows a short, friendly notice. Raw errors are never shown.

## Logo and look

The LemonEdge logo in `public/brand/lemonedge-logo.png` was supplied by me (Pratham) for this concept; the app never downloads or hotlinks it. If the file is removed, the header falls back to the text "Close Table, Prepared for LemonEdge". The styling follows the LemonEdge site: yellow pill buttons with a small accent dot, a yellow circle behind each page title's first letter, yellow blocks with black text and warm cream panels. Close Table stays the product name, and the footer on every page says it is a personal concept, not an official LemonEdge product.

---

## Deploy to Vercel (private)

### 1. Push to a new GitHub repository

Create an empty **private** repository on GitHub (no README, no .gitignore), for example `close-table`. Then, from this folder:

```bash
git remote add origin https://github.com/<your-username>/close-table.git
```

```bash
git branch -M main
```

```bash
git push -u origin main
```

### 2. Import into Vercel

1. Go to https://vercel.com/new and pick **Import Git Repository**, then choose `close-table`.
2. Framework preset: **Next.js** (detected automatically). Leave build and output settings as they are.
3. Open **Environment Variables** and add:
   - `ANTHROPIC_API_KEY` = your Anthropic API key
   - `AI_MODEL` = optional; leave it out to use the default
4. Click **Deploy**. It takes about a minute.

To add or change variables later: Project, Settings, Environment Variables, then redeploy (Deployments, the latest one, Redeploy).

### 3. Keep the URL private

- Turn on **Deployment Protection**: Project, Settings, Deployment Protection, then **Vercel Authentication** (anyone opening the link must be signed in to your Vercel team). For an interview link you can share, use a **Shareable Link** from the deployment's Share menu, or Password Protection if your plan has it.
- The site already sends `noindex, nofollow` (meta tag, `X-Robots-Tag` header and `robots.txt`), so search engines skip it.
- Do not post the URL publicly. It is a personal concept, not a LemonEdge product.

---

## What is in the MVP

| Screen | What it does |
| --- | --- |
| Case study | The five answers plus How I used AI, assumptions, dinner card, 6-step tracker, key numbers |
| 1. Plan | Dinner details, 5 topic presets, *Sharpen the topic* (title, 3 questions, closing question), LemonEdge attendees |
| 2. Venue | Filters, 6 fictional venues with *My notes* and *Sample: verify* / *Verified by me*, add venue, *Rank for this dinner* (top 3 with tradeoff), *Select venue* adds the minimum spend to the budget |
| 3. Guests | CSV upload with validation and a template, 24 fictional guests, fit score with breakdown, recommended mix, statuses, search strings, invite drafts in the host's voice |
| 4. Seating | Visual round table, auto-seat rules, *Why here*, drag or tap to swap, printable name cards |
| 5. Event ops | Budget vs total, cost per seat and per meeting, 10-item checklist, editable run of show, guest one-pagers |
| 6. After the dinner | Notes (off the record), content pack (LinkedIn, X thread, video hooks, host quote request) with rule checks; **Quotes & posts**: gather quotes from replies, feedback forms and notes, a quote bank with per-guest permission, a testimonial request email, and posts from approved quotes (LinkedIn, X, carousel, quote cards); follow-ups per attendee, next invite list and *Start next dinner with these* |
| Results | Funnel, acceptance and show rate, meetings and pipeline per guest, content engagement, cost per meeting |
| Approvals | Every draft waiting for approval, with Review and Approve |

Also: **Export** (guest list CSV, content pack Markdown) and **Reset demo data** in the header. State is saved in your browser (localStorage); there is no database and no login.

### AI routes

All under `app/api/ai/*`, each with a zod schema for structured output and a deterministic template fallback:
`sharpen-topic`, `rank-venues`, `score-guests`, `invite-draft`, `guest-brief`, `content-pack`, `gather-quotes`, `quote-posts`, `follow-ups` (plus `status` for the badge).

---

## Version 2: the case study

The brief: host 12 senior finance leaders from private equity firms at a dinner in New York, $5,000 all in. Version 2 answers its five questions inside the app.

- **Inputs you type in.** On Plan, set the number of finance leaders (host included) and the all-in budget. Defaults are the case study: 12 guests plus 2 from LemonEdge (14 seats) and $5,000. Seats, invite target (about 1.75x), guest mix, budget split, venue fit, cost per seat and success targets all recalculate.
- **All-in budget.** Event ops builds the budget backwards: photographer ($500) and print ($54) first, then the most food and wine that fits once NYC tax (8.875%) and a 20% tip are added. $5,000 = $3,450 food and wine + $306 tax + $690 tip + $500 + $54. Tax, tip, photographer and print are editable.
- **Venues ranked on all-in cost**, not the headline minimum spend.
- **Guests:** private equity only. A sample roster of 27 customers (19 in North America) suggests 2 or 3 customer advocates; magnets are never customers. A "Where the guests come from" card explains the sources: CRM, Sales Navigator, warm intros.
- **Team:** who does what internally, with owners and dates. **Five memorable moments**, **photo consent and shot list**, and **risks with a plan B**.
- **After the dinner:** a T+1 to T+30 timeline, a per-guest debrief (hot, warm, cold) that sets each guest's next step, and "Open in email" on approved follow-ups (opens your own mail app; nothing sends automatically).
- **Results:** actual against targets (meetings, opportunities, co-host, approved quotes), cost per meeting, content reach.
- **Removed:** the Roadmap page (now a short "What's next" box) and the New dinner page (upload a CSV on Guests instead).

## Decisions I made

- **"12 seats" means the whole table.** The host and LemonEdge attendees sit at it too. With 2 LemonEdge seats that leaves 9 guest seats, which is why the sample has 9 attendees. The recommended mix and the "invite about 20" target scale from the guest seats.
- **The host counts as a client.** The sample seats 3 client voices (2 guests plus the host), 1 magnet and 5 prospects, which fits "2 to 3 clients, 6 to 7 prospects, 1 to 2 magnets" at a 12-seat table.
- **Testimonials are not table talk.** Chatham House covers what was said at the table, so table insights are never named, whatever anyone ticks. A testimonial about the evening itself can be named, but only with the guest's written permission, recorded next to the quote. The credit line is built in code from that permission; the AI is told to use it as given and never decides who is named. Testimonials gathered by the AI must appear word for word in the pasted replies, or they are dropped.
- **The sample shows a finished dinner.** Vol. 1 is pre-filled through results so every screen has something to show. Steps 1 to 5 are approved, and 7 post-dinner follow-ups are left as drafts on purpose so the approvals counter is live. The content pack is not pre-generated so *Generate* is the moment in the demo.
- **Scoring is rules-based and transparent.** Six factors (seniority 25, firm type 15, AUM 15, signals 20, topic fit 15, relationship 10). Live AI can rescore, but must return the same six-factor breakdown so the "why" stays explainable.
- **Seating is a deterministic search,** not AI. Magnets are pinned beside the host; then a pairwise-swap search with fixed restarts minimises penalties (same firm adjacent, LemonEdge adjacent, prospect without a client neighbour, same firm type adjacent). Same input, same table.
- **Content rules are enforced in code, not just in the prompt.** After generation, guest names, surnames, firm names, fund sizes and fund numbers are stripped, em dashes and emojis removed, X posts numbered and clamped to 280 characters, LinkedIn clamped to 1,300. Checks are shown under each piece and re-run when you edit.
- **Editing an approved draft sends it back to draft.** Approval always refers to the text that will be used.
- **Follow-up owners:** prospects go to Sales, magnets to the host, clients and partners to Marketing. Due dates default to 7 days after the dinner for Sales and 14 for the rest.
- **Next dinner** keeps the topic, city and budget, sets the date about 8 weeks out on a Thursday clear of quarter-end, shortlists the declined, waitlisted and engaged people, and (optionally) brings back the client voices. The host is left blank on purpose: pick a new client CFO.
- **Quarter-end warning** covers the last 14 days of each quarter and the first 14 days of the next.
- **UI components** follow shadcn/ui conventions (Radix primitives, cva variants, Tailwind) but were written by hand, because the shadcn registry was not reachable from the build environment. Swapping in generated shadcn components later is straightforward.
- **Native selects and date inputs** are used on purpose: they work best on phones.
- **Vercel AI SDK with the Anthropic provider,** as requested. Calls use low effort and a 55-second timeout; routes allow up to 60 seconds.
- **The second LemonEdge attendee** ("Jordan Ellery (sample)") is fictional, like every guest, firm and venue.
- **Search strings, not scraping.** The guest page gives LinkedIn, Sales Navigator and X search strings to copy. The app never scrapes LinkedIn or X.

## Project layout

```
app/                 pages (one folder per screen) and app/api/ai/* routes
components/          app shell, shared UI, guest list and invite drafts
components/ui/       button, card, input, badge, tabs, dialog, popover, menu, progress
lib/types.ts         data model
lib/seed.ts          fictional sample data
lib/store.ts         localStorage state
lib/scoring.ts       guest fit score and recommended mix
lib/seating.ts       seating rules and auto-seat
lib/content-rules.ts public content rules and checks
lib/fallbacks.ts     template output for every AI feature
lib/ai-server.ts     model config, system prompt, fallback handling
```
