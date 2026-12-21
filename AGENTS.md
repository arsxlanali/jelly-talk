# 8x Play Engineer take-home: instructions for coding agents

Read this whole file before doing anything. It explains what this project is, how it is scored and how to work.
The brief is in the **Brief** section at the end. Don't write product code until its **Scope agreed** part is filled in.

## What this is

A 72-hour take-home for the **Play Engineer** role at 8x. A Play Engineer owns a product from start to finish: picks
what to build, builds it, launches it and grows it to revenue, as the only engineer on it. The assignment checks
how one engineer works with AI agents to ship a polished, working product, and how they explain it.

**The brief (full text in the Brief section at the end) overrides anything below that disagrees with it.**
Its two top criteria: **(1) a clear, polished user experience: value within the first minute, no instructions;**
**(2) a clear path to money, built into the product.** Then code quality, product judgement and how much gets done.
The interviewer also said not to build anything complex: **few features done very well beats many done badly.**

## How it is scored

The brief's own criteria come first (above). The submission platform also scores automatically, then a person
reviews the work and decides:

| What is scored           | What it means for you                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------- |
| **Coding-agent logs**    | Your sessions are read. They show how well the engineer plans, prompts, checks and pushes the agent. |
| **Repo architecture**    | Folder structure, separation of concerns, typed boundaries, a clear data model.                      |
| **Walkthrough video**    | Camera on, voiceover. The engineer records it; you help prepare the demo and the outline.            |
| **GitHub contributions** | The commit history: small, regular, meaningful commits.                                              |

What the interviewer named, in order:

1. **UI/UX is the first thing they look at.** It must look professional, never like default AI output.
2. **Code quality**, checked automatically.
3. **AI agent logs**: "how good you are at prompting, how much you are pushing them."
4. **The video**: how the idea and the build are explained.

**Must-haves:** agent logs and a walkthrough video with camera and voiceover. If either is missing, the submission is sent back.

### What 8x says it looks for (from their own team)

- **Judgment, not just prompting.** "A layman will just be prompting: yes, let's do that. If you are really thinking, you
  will be fighting with AI on what we can do differently, which feature is more important, what problem we are
  solving." The logs should show the engineer making those calls and you laying out real options, not agreeing to everything.
- **Taste.** "If you are prompting, that's AI slop… the founders will just close the screen." Work from the engineer's
  references, never from defaults.
- **The process counts as much as the result.** How problems were hit and solved shows "the way you think", which they
  value over a shiny final product. Keep a short running log of problems, dead ends and fixes in `docs/DEVLOG.md`
  for the README and the video.
- **A real problem for real users**, built end to end, that the engineer can talk about from start to finish.
- **Distribution matters.** "Distribution is the moat": a clear answer to how the first users would find the product helps.
- **Potential and learning speed** over polish of experience: anything learned fresh for this project is worth showing.

## Time

- The clock starts when Start is pressed, and the brief appears only then.
- 72 hours, **tracked, not enforced**: a late submission is accepted, but the team sees how long it took. Aim to finish
  early, with a working deploy by roughly hour 48.
- A suggested plan (adjust it to the brief):

| Hours | Work                                                                                                |
| ----- | --------------------------------------------------------------------------------------------------- |
| 0–2   | Read the brief, write it below, agree the scope, the one core user journey and the data model.      |
| 2–4   | Set up: repo, Next.js, Supabase, lint/types/tests, first deploy to Vercel (an empty app that runs). |
| 4–8   | Design system: references, type scale, colours, spacing, base components.                           |
| 8–36  | Build in vertical slices, each one working end to end, committed and deployed.                      |
| 36–48 | Edge cases, empty/loading/error states, tests, mobile layout, polish.                               |
| 48–60 | README, architecture notes, seed/demo data, full test run against the live site.                    |
| 60–72 | Video, final check of the submission, send. Spare time for anything that breaks.                    |

## How to work (this is what the logs show)

- **Plan before code.** For each slice, write a short plan (files, data, steps, how it will be tested) and wait for
  approval before implementing.
- **Small, bounded tasks.** One slice or one component at a time. No giant generated pages.
- **Explain decisions in one or two lines** when there is a real choice (library, schema, trade-off), so the log shows reasoning.
- **Say when you are unsure or wrong.** Don't guess API fields or library options: check the docs or the installed
  version. If something fails, show the error and the fix; never hide it or skip a test to make it pass.
- **Expect pushback.** The engineer will review and correct your work; take the correction and fix the root cause.
- **Verify before saying done:** run the type check, lint, tests and the app itself. Say what you ran and what it showed.

## Stack (8x's own stack: use it unless the brief says otherwise)

- **Web:** Next.js (App Router) + TypeScript in strict mode. Tailwind; shadcn/ui as a base is fine, but restyle it.
- **Data and auth:** Supabase (Postgres, Auth, row-level security on every user table).
- **Hosting:** Vercel. Keep a live URL working from the first hours.
- **Payments, if there is a paid step:** Stripe in test mode.
- **Analytics, if useful:** PostHog. Track the key steps of the user journey.
- **Mobile, only if the brief asks:** React Native with Expo.

## Architecture rules

- Clear layers: UI components → feature modules → server actions / route handlers → a data access layer. No database
  calls inside UI components.
- Types are shared between the server and the client; validate every input at the boundary (zod).
- Database changes go in Supabase migrations, checked into the repo. Seed data for the demo goes in a seed script.
- Secrets only in environment variables. Commit `.env.example`, never `.env`.
- A few tests where they matter: core business logic, data access rules, and one end-to-end check of the main journey.
- No dead code, no unused dependencies, no TODO piles at the end.

## UI rules (this is scored first)

- Start from real references (Mobbin, Godly, Land-book, Page Flows) the engineer picks; write the design tokens down
  (type scale, colour palette, spacing, radius) and use only those.
- One consistent look across every screen. Avoid the usual AI defaults: purple gradients, emoji as icons, random
  shadows, centred everything, generic "Welcome to our app" copy.
- Every screen has real empty, loading and error states, and works on mobile width.
- Real, specific copy that fits the product. Accessible: labels, focus states, contrast, keyboard use.
- The engineer reviews every screen in the browser with realistic data; expect design iterations.

## Product rules

- **The idea taps into something gaining momentum now** (a shift in how people work, create, learn or spend; a new AI
  capability; a behaviour taking off on social platforms). The note must say why now.
- **Value within the first minute, without instructions.** Let a first-time user try the core action before signing up
  where possible; ask for sign-up at the moment it's needed (to save, or to get more). Design the onboarding, the core
  flow and the moment of value first, and test them as a stranger would.
- One core user journey, finished: first open → the main action → the moment of value → the paywall → paying → coming back.
- **Monetisation is required and built into the product:** a paywall, subscription, credits or premium tier, whichever
  fits. It must be obvious where and why a user pays and what they get. Build a **working Stripe checkout in test mode**
  (the brief calls it a strong plus), with the paid state actually unlocking something (webhook → database → UI).
- "Make it your own. Use the product as your reference, not your blueprint": if a reference product is named, take
  inspiration from it, never copy its name, branding or design.
- If the app calls an AI model: limit free use per user, cache repeated requests, set a spend cap and rate limits,
  and log the cost of each call. (The interview asked about free sign-ups running up a large AI bill overnight.)

## Git and GitHub (contributions are scored)

- Push to GitHub from the first hour. Commit after every working step, with clear messages
  (`feat: add checkout step`, `fix: handle empty search`, `chore: set up lint`).
- Small commits over the whole period, never one huge commit at the end. Don't rewrite or squash history.
- Feature branches with pull requests are welcome; keep `main` deployable.

## Submission checklist (the engineer does this; help prepare it)

- [ ] Live URL (deployed web app, or a build/Expo link for mobile) that the team can try themselves.
- [ ] Link to the code repository (make sure they can open it).
- [ ] A short note, drafted in `docs/SUBMISSION_NOTE.md`, with four parts: **the idea** (what, who for, why now);
      **the user journey** (first open → moment of value); **monetisation** (pricing, where the paywall sits, why users
      pay); **the first 100 paying users** (how you'd get them).
- [ ] Live URL works when logged out, with a demo account or seed data if needed, and test-mode card details in the note.
- [ ] README: what it is, who it's for, the user journey, architecture (a short diagram), how to run it, decisions and
      trade-offs, what's next.
- [ ] Type check, lint and tests pass. No secrets in the repo.
- [ ] Coding-agent logs exported from the first session to the last (Claude Code keeps sessions as `.jsonl` files
      in its config folder under `projects/`; Codex keeps them under `~/.codex/sessions/`).
- [ ] Walkthrough video on Loom, **5 to 10 minutes, camera on, voiceover**, with a link anyone can open **without
      requesting access**: 1. the idea, who it's for and why now, 2. the product **as a new user**: first open to the moment of value, 3. **where and how it makes money**: hit the paywall and pay in test mode, 4. key decisions (product, design,
      architecture) and how AI was used, with one example of correcting the agent and one hard problem solved, 5. the first 100 paying users and what you'd build next.
- [ ] On the submission page: the note and links only save when sent, so **don't reload or leave the page before
      sending**. A sent submission can't be edited: check everything first.

## Brief

**The brief (verbatim):**

> **The brief**
> Make it your own. Use the product as your reference, not your blueprint.
>
> **The assignment**
> This is the job in miniature. You choose what to build.
>
> Pick a product idea that taps into something gaining real momentum right now: a shift in how people work, create,
> learn or spend, a new capability AI has unlocked, or a behaviour you see taking off on social platforms. Then build a
> working version of it.
>
> It can be a web app or a mobile app, whichever suits the product you choose. Use any stack you like.
>
> **What we care about most**
> We will judge two things above everything else.
>
> 1. A clear, polished user experience
>    A first-time user should understand what the product does and get value from it within the first minute, without
>    instructions. Think carefully about onboarding, the core flow and the moment the user gets what they came for. Fewer
>    features done well beats many features done badly.
>
> 2. A clear path to money
>    It must be obvious how this product makes money. Build the monetisation into the product itself: a paywall, a
>    subscription, credits, a premium tier or whatever model fits. Show us exactly where and why a user would pay, and what
>    they get when they do. A working checkout (test mode is fine) is a strong plus.
>
> We will also look at code quality, product judgement and how much you get done in the time.
>
> **What to submit**
> A link to the live product (a deployed web app, or a build or Expo link for mobile) we can try ourselves
> A link to the code repository
> A short note covering:
> The idea: what it is, who it is for, and why now
> The user journey: the path from first open to the moment of value
> Monetisation: pricing, where the paywall sits, and why users will pay
> Getting the first 100 paying users: how you would do it
>
> **Walkthrough video**
> Record a short Loom (5 to 10 minutes). Walk through the product as a new user would, show where and how it makes money,
> and explain your key decisions and what you would build next. Include a video link we can open without requesting access.
>
> **About this assignment**
> You're competing with exceptional talent from around the world, including San Francisco and top universities. This is
> your opportunity to stand out. Bring your best thinking, care, and effort to the assignment.

**Scope agreed** (decided by the engineer):

- **Idea, who it's for, why now:** a web app where English learners worldwide practise speaking out loud with
  animated jelly characters, each one a learning mode. Reference product: Verbi (a 2D-character speaking tutor,
  ~$27.8K MRR from ~5,500 subscriptions within 8 months, TrustMRR, Dec 2026). Ours: web, talking within 10 seconds with
  no sign-up, a cast with personality, a kind correction after every turn. Why now: Duolingo is moving its character
  video call into its main paid plan, live voice AI now costs cents a minute, and AI apps earn more per payer
  (RevenueCat 2026).
- **Moment of value:** within the first minute the user is talking to Pip; after the call they see 3 specific things to
  fix in their own English, with corrected sentences.
- **Core user journey:** land → Pip waves → "Talk to Pip" (mic permission) → 3-minute chat about their day (Pip
  listens, thinks, talks; a "say it better" chip after each turn) → result screen (3 fixes, best sentence, filler
  words; full report blurred) → paywall → Stripe test checkout → unlocked: Sterling (job interview) walks in.
- **Cast (original; see the Jellico rule below):** Pip (round drop, peach #FF9F7A, chatty: everyday conversation,
  free); Sterling (upright block with a collar, navy-plum #4B4A8F, calm and warmly strict: job interview, Plus);
  Bloop (wide bean, lime #B8E05A, playful: pronunciation, Plus); Miso (puddle with a backpack bump, teal #3CC2B4,
  easygoing: travel, Plus). Locked characters are visible and idle-animate.
- **Monetisation:** Free: Pip, 3 min/day, short result card, no sign-up. **Plus: $12.99/month or $59.99/year (yearly
  shown first), 7-day trial:** all characters, 30 min/day fair use, full report after every call, memory across calls,
  progress and streak. Paywall at: the result screen after the first call, tapping a locked character, the daily cap.
  The paywall says "cancel anytime, reminder before the trial ends". Stripe Checkout (test) → webhook →
  `subscriptions` row → instant unlock.
- **In scope:** landing with the cast; one live voice call (Gemini Live over WebSocket, short-lived token from our
  server, transcription on); jelly character engine (SVG + springs; idle, listening, thinking, speaking, happy;
  mouth from audio loudness); feedback after the call (`gemini-3.8-flash`, structured JSON); result screen; paywall;
  Stripe test checkout; Sterling unlocked for real; usage caps and spend guards; PostHog funnel.
- **Added 21 Dec 2026 (engineer approved):** playable Miso (café and hotel travel scenes, gated by a scripted trial)
  and Bloop as a sound game (Ear and Echo rounds; the Mouth round only if Gemini passes the sound test). Google
  (Gemini) for both. Plans: `docs/slices/miso-bloop-build.md`.
- **Out of scope (v2, mention under "what's next"):** phoneme-level pronunciation scores (Azure Pronunciation
  Assessment), mobile app, other languages, real (non-test) payments.
- **Data model (Supabase, RLS on every table):** `profiles`; `sessions` (character, started_at, seconds, transcript
  jsonb, feedback jsonb); `usage_daily` (user, date, seconds); `subscriptions` (Stripe ids, status, period_end).
  Anonymous sign-in first, linked to an email at the paywall.
- **Cost and guards:** Gemini Live lists $0.005/min in + $0.018/min out, but reports say the whole context is billed
  again each turn: plan for ~$0.05–0.10/min. A token is minted only if minutes are left; calls end at the cap on server
  and client; per-IP limit for anonymous users; a global daily spend ceiling (env var); tokens logged per call. One
  `VoiceProvider` interface so a cheaper path (OpenAI realtime mini, or speech-to-text + model + text-to-speech) can
  replace it.
- **First 100 paying users:** 10 micro-creators who teach English on TikTok/Instagram, paid per video, linking to
  "talk to Pip for 3 minutes"; a shareable "my speaking level" card from the result screen; Reddit r/EnglishLearning
  and language Discords; a Product Hunt launch. Assumption: ~15K visitors → 20% try a call → ~3.5% pay ≈ 100.
- **Jellico rule:** https://jellico.vercel.app is inspiration. Its lisnce but we can use it for the demo purposes.

**Build order:** prove the riskiest part first: mic → Gemini Live → speaker working in the browser, deployed, before
any design work. Then the Jelly engine (Pip), the talk screen, feedback and result screen, paywall and Stripe, caps and
guards, polish, README and note, video.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
