# Talk with Pip (working name)

Practise speaking English out loud with animated jelly characters. Talk to Pip within 10 seconds, with no sign-up.
After 3 minutes, see 3 specific fixes to **your own** sentences.

> Status: foundation in place; the product is being built in slices. See [docs/implementation-plan.md](docs/implementation-plan.md).

## Who it's for, and why now

English learners worldwide who can read and write but freeze when they speak. Live voice AI now costs cents a minute,
character-led speaking practice is moving into mainstream paid plans, and nobody yet offers a web-first,
no-install way to start talking in seconds. The full reasoning is in [AGENTS.md](AGENTS.md#brief).

## The journey

Land → Pip waves → **Talk to Pip** (mic) → a 3-minute chat about your day → result: 3 fixes, your best sentence,
filler words (full report blurred) → **Plus**: $12.99/month or $59.99/year, 7-day trial → Stripe Checkout (test) →
Sterling, the job-interview coach, walks in.

## Architecture

Next.js 16.5 on Vercel · Supabase (Postgres, anonymous auth, RLS) · Gemini Live over WebSocket using short-lived tokens ·
Stripe Checkout + webhook · PostHog. Details, diagram, data model and security: [docs/architecture.md](docs/architecture.md).
Design system: [DESIGN.md](DESIGN.md). Decisions: [docs/decisions/](docs/decisions/). Build log: [docs/DEVLOG.md](docs/DEVLOG.md).

## Run it

```bash
nvm use            # Node 24 (>= 24.15)
npm ci
npx husky          # once: enables the pre-commit hook
cp .env.example .env.local   # fill in the keys
npm run dev        # http://localhost:3000
```

| Command            | What it does                                                        |
| ------------------ | ------------------------------------------------------------------- |
| `npm run check`    | typecheck, lint, format check, unit tests                           |
| `npm run build`    | production build                                                    |
| `npm run test:e2e` | Playwright on desktop and mobile (builds and serves the app itself) |

## Working with AI agents

The project is set up for Claude Code: [CLAUDE.md](CLAUDE.md) (working manual), `.claude/rules/` (path-scoped rules),
`.claude/settings.json` (permissions and sandbox), `.claude/hooks/` (a command guard and auto-format), skills
(`verify`, `new-slice`, `frontend-design`, `web-design-guidelines`) and two read-only review agents.

## What's next (beyond v1)

Résumé upload for Sterling (the job ad is in; the résumé needs file parsing and PII care), phoneme-level pronunciation scores, playable Bloop (pronunciation, [plan](docs/slices/bloop-sounds.md)) and Miso (travel, [plan](docs/slices/miso-travel.md)), a mobile app, more languages, live payments.
