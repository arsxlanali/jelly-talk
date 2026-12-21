# CLAUDE.md

@AGENTS.md

The brief, the agreed scope and how this work is judged are in AGENTS.md (imported above). This file is the working
manual. Detailed rules load from `.claude/rules/` when you touch matching files.

## Product in one breath

Web app where English learners practise speaking out loud with animated jelly characters. Talk to Pip within 10
seconds, no sign-up; after 3 minutes see 3 specific fixes to your own English. Plus ($12.99/mo, $59.99/yr, 7-day
trial) unlocks the other characters, longer calls and the full report. One journey, finished and polished:
**land → talk to Pip → result → paywall → Stripe test checkout → Sterling unlocked → come back.**

## Stack

Next.js 16.5 (App Router, `cacheComponents` on) · React 19.3 · TypeScript strict · Tailwind 4 · Supabase (Postgres,
anonymous Auth, RLS) · Gemini Live (browser WebSocket, ephemeral token) · Stripe Checkout (test) · PostHog · Vercel ·
Vitest · Playwright. Node ≥ 24.15, npm.

Next 16.5 differs from older Next versions: read `node_modules/next/dist/docs/` before using an unfamiliar API. For
other libraries use Context7 or the official docs. Never guess an API field, model name or option.

## Commands

| Command                             | What                                                                               |
| ----------------------------------- | ---------------------------------------------------------------------------------- |
| `npm run dev`                       | Dev server on :3000                                                                |
| `npm run check`                     | typecheck + lint (0 warnings) + format check + unit tests; run before every commit |
| `npm run build`                     | Production build                                                                   |
| `npm run test:e2e`                  | Playwright (builds and serves on :3100; `E2E_BASE_URL=… ` to hit a deploy)         |
| `npx supabase migration new <name>` | New migration (applying it remotely needs approval)                                |

## Where things go

```
src/app/             routes only, thin (pages, layouts, route handlers, actions)
src/features/<x>/    one domain: components/, hooks/, client logic, schemas  (jelly, voice, feedback, billing, characters)
src/server/services  business rules: caps, entitlements, spend, feedback      (server-only)
src/server/db        the only Supabase queries, one file per table             (server-only)
src/components/ui    design-system primitives
src/lib              env, logger, analytics, small utils
supabase/            migrations + seed.sql        tests/e2e/   Playwright
```

Dependency direction: app → features → server/services → server/db. UI never imports `@/server/*` (lint enforces it).

## How we work

1. **Plan first.** Use the `new-slice` skill; wait for approval before product code. Lay out real options when there
   is a choice and recommend one; push back when something is not worth building.
2. **Small vertical slices**, each working end to end, on its own branch, merged through a PR (see Git below).
3. **Verify before "done"** with the `verify` skill: checks, build, browser at 375 and 1280, console, states, diff.
   Say what you ran and what it showed. If something fails, show the error and the fix.
4. Log problems, dead ends and fixes in `docs/DEVLOG.md` as they happen (they feed the README and the video).
5. Update `docs/architecture.md` / `DESIGN.md` / an ADR in `docs/decisions/` when a decision changes.

## Git (the history is read by reviewers)

- **Never commit to `main`.** One branch per slice: `<type>/<kebab-scope>`, e.g. `feat/voice-spike`,
  `feat/stripe-checkout`, `fix/mic-permission-safari`, `docs/submission-note`. Merge via PR (merge commit, no squash),
  delete the branch. `main` is always deployable.
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org) with a scope:
  `feat(voice): mint Gemini tokens only when minutes remain`. Imperative, lowercase, no period, ≤ 72 chars.
  The body says **why** and names the trade-off or the bug, not a file list. One logical change per commit.
- Scopes in use: `voice`, `jelly`, `talk`, `feedback`, `billing`, `db`, `auth`, `ui`, `design`, `lib`, `e2e`, `ci`,
  `deps`, `lint`, `claude`, `mcp`, `architecture`, `adr`.
- **No AI attribution** trailers or PR footers (`.claude/settings.json` `attribution` is off).
- **PRs** use `.github/pull_request_template.md`: what and why, how it was verified (commands + screenshots), risks.
- Enforced by `.husky/commit-msg` (`scripts/commit-message.mjs`), `.husky/pre-commit` (blocks `main`) and the agent's
  `guard-bash.mjs`. Never bypass them.

## Definition of done

The acceptance criteria are met · `npm run check` and `npm run build` pass · the flow works in a browser on mobile
and desktop with zero console errors · loading/empty/error states are designed · no secrets, `any`, TODOs or dead code ·
docs and DEVLOG updated · committed.

## Common mistakes to avoid here

- Building UI from defaults instead of `DESIGN.md` tokens (purple gradients, emoji icons, generic copy).
- Minting a voice token without the cap and spend checks, or trusting seconds reported by the client.
- Treating the Stripe success redirect as proof of payment (only the webhook grants Plus).
- Putting transcripts or emails into logs or PostHog.
- Copying anything from the Jellico reference (code, shaders, characters, name, fonts): feel only.
- Using a Next.js API from memory that changed in 16.x.

## Docs

Research and proposed product evolution: `docs/product/README.md` links the evidence, learning design, UX,
engineering, economics and roadmap. These are proposals, not changes to `AGENTS.md` Scope agreed. Preserve the
approved first-minute guest journey, original character identity, built-in monetization and bounded AI spending.
Do not implement a research recommendation until its bounded slice is approved. Distinguish observed behavior,
vendor claims, user anecdotes and hypotheses; never market an unvalidated CEFR or pronunciation score.

`DESIGN.md` (design system and motion) · `docs/architecture.md` (system, data model, security, observability,
performance, deployment) · `docs/implementation-plan.md` (roadmap) · `docs/decisions/` (ADRs) · `docs/DEVLOG.md`.
