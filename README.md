# Jelly Talk

<p align="center">
  <img src="docs/media/jelly-talk-launch.gif" width="800" alt="Jelly Talk launch film: Pip's call, the fix to your own sentence, the paywall, Sterling unlocked">
</p>

Practise speaking English out loud with animated jelly characters. Talk to Pip within seconds, with no sign-up.
After a 3-minute call, see specific fixes to **your own** sentences.

**Live:** https://jelly-talk.vercel.app · **Code:** https://github.com/arsxlanali/jelly-talk · Stripe test card
`4242 4242 4242 4242`, any future date, any CVC.

Built in 72 hours as the 8x Play Engineer take-home. The brief and the agreed scope are in [AGENTS.md](AGENTS.md#brief);
the short pitch is in [docs/SUBMISSION_NOTE.md](docs/SUBMISSION_NOTE.md).

## Who it's for, and why now

Adult English learners who can read and write but freeze when they have to speak. Speaking practice needs someone
to talk to, and a tutor costs more than most learners can pay every week. Live voice AI now costs cents a minute,
Duolingo is moving its character video call into its main paid plan (Q3 2026 shareholder letter), and AI apps earn
more per payer (RevenueCat 2026). What the big apps still don't do before you pay: let you talk at once, then show
you what to say better, in your own sentences.

## The journey, as built

1. **Land.** Pip waves from a jelly stage; the rest of the cast waits beside him, locked.
2. **Talk to Pip.** One tap (the _My day_ topic is preselected), allow the mic, and Pip starts talking. Free visitors
   get one 3-minute call a day. Pip listens, thinks and answers; the jelly's mouth follows his voice.
3. **Result.** Up to 3 fixes, each "you said → better → why", or "nothing to fix" when there honestly isn't one.
   Then your best sentence, your filler words and a cautious speaking range ("Likely A2–B1 · an estimate from one
   short call, not a test"). The full report (fluency, grammar, vocabulary, what to practise next) shows only its
   headings: it is Plus.
4. **Paywall** at three moments: after the result, on tapping a locked character, and at the daily cap. It answers
   the door you came through: your report, more time, or the friend you tapped.
5. **Stripe Checkout (test mode)**, 7-day trial. The page says the date of the first charge and how to pay nothing.
6. **Unlocked.** The webhook writes the subscription, the welcome screen waits for it, and the friend you came for
   walks in:
   - **Sterling**, the job-interview coach, interviews you for your own role, optionally from a pasted job ad.
   - **Bloop** plays an ear game: 16 words from a pair that sounds alike (ship/sheep, light/right, berry/very,
     bed/bad). Every answer gets colour, an icon, sound and movement, and Bloop coaches: a mouth tip after a miss, a
     cheer for a streak.
   - **Miso** plays the waiter or the hotel desk. You go in with a goal and something goes wrong; the result says
     whether you got what you came for.
7. **Come back.** Pip brings your top fix from last time into the next call, without quizzing you. _Your practice_
   has a tab per friend, in that friend's colours, with your past calls. Signing in with Google keeps them across
   devices.

## Plans

From [`src/features/billing/plans.ts`](src/features/billing/plans.ts), the only place prices and limits live.

|                  | Free                               | Plus                                                   |
| ---------------- | ---------------------------------- | ------------------------------------------------------ |
| Price            | $0, no sign-up                     | $59.99/year (shown first, $5.00/month) or $12.99/month |
| Characters       | Pip                                | Pip, Sterling, Bloop and Miso                          |
| Live talk        | one 3-minute call a day            | 120 minutes a month, up to 15 a day, up to 10 per call |
| After every call | fixes, best sentence, filler words | the same, plus the full report                         |
| Trial            | none needed                        | 7 days, cancel from the app (Stripe billing portal)    |

## Architecture

```mermaid
flowchart LR
  B[Browser<br/>Next.js pages, jelly renderer,<br/>mic + speaker over WebSocket]
  subgraph Vercel
    R[Route handlers + server actions<br/>voice session · finish · plan · webhook]
    S[Services<br/>caps · spend · entitlements · feedback]
    D[Data access<br/>one file per table]
  end
  SB[(Supabase<br/>Postgres, anonymous auth, RLS)]
  GL[(Gemini Live)]
  GF[(Gemini Flash<br/>feedback JSON)]
  ST[(Stripe Checkout<br/>test mode)]

  B --> R --> S --> D --> SB
  S -- mint ephemeral token --> GL
  B <-- audio, with the token --> GL
  S --> GF
  B -- checkout --> ST
  ST -- signed webhook --> R
```

Layers go one way: `src/app` (thin routes) → `src/features/<domain>` (UI and client logic) → `src/server/services`
(business rules) → `src/server/db` (the only Supabase queries). Lint stops UI code from importing the server. Voice
goes through one `VoiceProvider` interface, so a cheaper provider can replace Gemini. Full detail, data model and
security: [docs/architecture.md](docs/architecture.md). Design system: [DESIGN.md](DESIGN.md).

## Key decisions and trade-offs

- **No sign-up before value.** Every visitor is an anonymous Supabase user with RLS from the first request; Google
  sign-in links to the same user later, so calls and Plus carry over
  ([ADR 0002](docs/decisions/0002-anonymous-auth-first.md)).
- **The browser talks to Gemini Live directly** with a short-lived token from our server, over a plain WebSocket
  (the SDK was 173 kB gzipped). The system prompt is locked into the token, so devtools can't turn Pip into a free
  general assistant ([ADR 0001](docs/decisions/0001-voice-via-ephemeral-token.md),
  [ADR 0005](docs/decisions/0005-plain-websocket-for-gemini-live.md)).
- **Spend guards before the token exists.** Tokens can't be revoked, so seconds are reserved when the token is
  minted, in one Postgres transaction that checks the visitor's minutes left, 5 call starts a day per IP (salted
  hash) and a global daily spend ceiling, priced at a worst case of $0.10/min. Hanging up early refunds nothing
  ([ADR 0009](docs/decisions/0009-reserve-voice-seconds-at-mint.md)).
- **A monthly pool for Plus.** The first plan allowed 30 minutes a day: ~$67 a month in voice for a heavy learner
  against ~$5 a month from the yearly plan. Now 120 minutes a month, ~$9 at full use. The yearly plan still loses
  money if a learner uses the whole pool; we accept that until real cost per minute is measured
  ([ADR 0011](docs/decisions/0011-plus-monthly-voice-pool.md)).
- **Only the webhook grants Plus.** The success redirect proves nothing; the webhook verifies the signature, stores
  the event id first, re-reads the subscription from Stripe and writes it. Prices are sent inline from `plans.ts`
  ([ADR 0010](docs/decisions/0010-plus-from-the-webhook-with-inline-prices.md)).
- **Bloop's game costs nothing per play.** His words and his lines are recorded once and served as files; nothing
  calls a model during a round. Written, reviewed lines beat a generated roast here: instant, free and never unkind.
- **Our own jelly renderer.** A hand-written WebGL2 signed-distance-field shader with springs, instead of three.js
  (136 kB gzipped for one sphere) ([ADR 0007](docs/decisions/0007-sdf-jelly-renderer.md)); characters are data.
- **Ask before measuring.** PostHog tracks the funnel from landing to payment only after the visitor agrees
  ([ADR 0012](docs/decisions/0012-ask-before-measuring.md)); transcripts and emails never reach analytics or logs.
- **Model output is untrusted.** Feedback JSON is parsed with zod and rendered as text. Learner text that reaches a
  prompt (the remembered fix, Sterling's role) is flattened to one quoted line.
- **Honest claims.** No certified level, no pronunciation score, no reminder email we can't send. Research and its
  evidence labels: [docs/product/README.md](docs/product/README.md).

All decisions: [docs/decisions/](docs/decisions/). Problems, dead ends and fixes as they happened:
[docs/DEVLOG.md](docs/DEVLOG.md).

## How AI agents were used

Built with Claude Code, one engineer directing. The setup is in the repo: [CLAUDE.md](CLAUDE.md) and
[AGENTS.md](AGENTS.md) (working manual and brief), [`.claude/rules/`](.claude/rules/) (rules that load per path),
`.claude/settings.json` (permissions, sandbox), `.claude/hooks/` (a command guard and auto-format), skills
(`new-slice` to plan before code, `verify` before "done") and two read-only reviewer agents (security, UI).

Every slice was planned and approved before code, built on its own branch and merged through a PR after CI.
Research ran as parallel agents; independent slices ran in separate git worktrees. Prompts were tested with real
Gemini calls, not only mocks: one live test showed Pip praising a learner for a mistake they kept making, because an
example in his instructions had become his catchphrase. Screens were reviewed in the browser at phone and desktop
widths before every commit, and rebuilt when the engineer said they missed (Bloop's first feedback round was
"meaningless"; the second made him "soulless"; the third coaches). Corrections from the engineer, and pushback from
the agent, are logged in [docs/DEVLOG.md](docs/DEVLOG.md).

## Run it

```bash
nvm use                      # Node 24 (>= 24.15)
npm ci
npx husky                    # once: enables the commit hooks
cp .env.example .env.local   # fill in Supabase, Gemini, Stripe and guard values
npm run dev                  # http://localhost:3000
```

| Command            | What it does                                                        |
| ------------------ | ------------------------------------------------------------------- |
| `npm run check`    | typecheck, lint (0 warnings), format check, unit tests              |
| `npm run build`    | production build                                                    |
| `npm run test:e2e` | Playwright on desktop and mobile (builds and serves the app itself) |

For checkout locally, forward Stripe's subscription events to `/api/stripe/webhook` with `stripe listen`, using the
same secret key as the app (`--api-key`). Migrations are in [`supabase/migrations/`](supabase/migrations/).

## What's next

- **Measure the funnel and the real cost per minute**, then tune the free call and the Plus pool from data.
- **Bloop remembers your weak words** and brings them back on a 1/3/7/14/30-day schedule (spaced review).
- **More scenes for Miso**, and a second surprise in each ([plan](docs/slices/miso-bloop-build.md)).
- **Practice without live voice** (replaying a saved fix, a short recall task) so Plus costs less per learner.
- Résumé upload for Sterling; phoneme-level pronunciation scores; a mobile app; more languages; live payments with a
  reminder email before the trial ends.
