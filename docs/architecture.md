# Architecture

The scope and the reasons behind it are in [AGENTS.md](../AGENTS.md#brief). This document covers how the product is built.
Decisions with real alternatives have an ADR in [decisions/](decisions/).

## Google-first account recovery and saved practice

See [Google authentication setup and flow](engineering/google-auth.md). `/practice` reads bounded owner-scoped session summaries through `/api/practice`; full reports retain the existing entitlement checks. Permanent accounts are recognized from verified Supabase identity and are never prompted for another email. Guest Google linking preserves UUID; callback cookie writes are committed only after owner verification. Existing-account conflicts preserve the guest instead of merging automatically. A result can offer a self-guided phrase recall exercise; it does not record a pronunciation or mastery score.

## Account-aware navigation

The landing, pre-call and shared page headers use one account control. A layout-level client provider reads `GET /api/account` (verified identity, bounded display name only; private/no-store), refreshes on navigation/tab return, and shows separate loading/error states. The invisible pathname observer is isolated in Suspense so static page shells remain prerenderable. Guests see Sign in, permanent accounts see practice and an accessible native disclosure. Google initiation lives in `app/auth/actions.ts`. Same-origin `POST /api/account/signout` invokes the shared local-signout service; the provider aborts stale status reads, clears its display state, and returns home only after success. No user table, report lookup or AI request is involved.

## 1. System

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js pages<br/>RSC + client islands]
    Jelly[Jelly engine<br/>SVG + springs]
    Call[useLiveCall<br/>mic, AudioWorklet, WS]
  end
  subgraph Vercel["Vercel (stateless functions)"]
    RH[Route handlers<br/>voice session, finish, webhook, health]
    SA[Server actions<br/>link email, start checkout]
    SVC[Services<br/>caps, spend, entitlements, feedback]
    DAL[Data access<br/>one file per table]
  end
  Gemini[(Gemini Live<br/>WebSocket)]
  Flash[(Gemini Flash<br/>feedback JSON)]
  SB[(Supabase<br/>Postgres + Auth + RLS)]
  Stripe[(Stripe Checkout<br/>test mode)]
  PH[(PostHog)]

  UI --> RH & SA
  Call -- ephemeral token --> Gemini
  RH --> SVC --> DAL --> SB
  SA --> SVC
  SVC --> Flash
  SVC -- mint token --> Gemini
  Stripe -- webhook --> RH
  SA -- create session --> Stripe
  UI --> PH
  RH --> PH
```

**Main journey, step by step**

1. `/` (static) shows the cast. "Talk to Pip" → client asks for the mic → Supabase anonymous sign-in (if no session).
2. `POST /api/voice/session {character}` → the route gets the Supabase user (or signs in anonymously) → one
   transaction (`reserve_voice_call`) checks and reserves seconds left today, call starts from this IP today (IPv6
   counted per /64) and the day's worst-case spend against the ceiling, with free calls held to half of it (ADR 0013) →
   a new anonymous user is made only if the IP still has call starts left → mints a Gemini ephemeral token for exactly the granted seconds
   (locked to the model and system prompt) → records a `sessions` row → returns `{ token, maxSeconds, sessionId, … }`. Seconds are charged here, not at the
   end: tokens can't be revoked (ADR 0009).
   The talk screen asks `GET /api/voice/minutes` first, so what is left, or that it is used up, shows before a setup or the mic prompt; that
   answer is only for the page, and the reservation decides.
3. The browser streams 16 kHz PCM to Gemini Live and plays 24 kHz audio back; transcription is on for both sides;
   the jelly's mouth follows output loudness. The client stops at `maxSeconds`; the token expiry is the server-side backstop.
4. `POST /api/sessions/{id}/finish {transcript}` → `claim_call_feedback` takes the session atomically (owner only, at
   most 3 attempts, until 10 min after the token expires; a retry reuses the stored transcript; refused with 503 once
   the day's spend ceiling is reached; at most 20,000 characters) → under 15 learner
   words skips the model (`too_short`) → otherwise Gemini Flash returns the feedback JSON (zod-validated, 15 s
   timeout) → filler words are counted in code → it is stored on the session and its cost added to `spend_daily`.
   Call seconds were already charged at mint.
5. `/result/{id}` is a client page that reads `GET /api/sessions/{id}` (polling while `writing`): 3 fixes, the best
   sentence and filler words. The full report stays on the server unless the user is Plus; free visitors get its
   headings only, so there is nothing to un-blur in the browser.
6. `/plus` (paywall and pricing page in one) → server action `checkout` → Stripe Checkout (7-day trial, price inline from `plans.ts`,
   `metadata.user_id` = the anonymous user) → the webhook verifies, records `event.id`, re-reads the subscription from
   Stripe and upserts `subscriptions` → `/plus/welcome?friend=…` greets the friend they came for and polls
   `GET /api/plan` until it says Plus (ADR 0010). Every paid feature re-checks the plan on the server: Plus-only friends, 10-minute calls and the monthly minutes, the full
   report. No client-side flag grants access.

## 2. Code layout

```
src/
  app/                    routes only: pages, layouts, route handlers, server actions (thin)
  features/<domain>/      jelly · voice · feedback · billing · characters
    components/           React components for this domain
    hooks/                client hooks (useLiveCall, useJelly)
    *.ts                  client logic and zod schemas shared with the server (no secrets)
  server/                 "server-only"
    services/             business rules; return typed results
    db/                   Supabase queries, one file per table; types.ts generated
  components/ui/          design-system primitives (Button, Dialog, Chip, Skeleton)
  lib/                    env.ts, logger.ts, analytics.ts, small utils
supabase/migrations/      SQL migrations (+ seed.sql)
tests/e2e/                Playwright
```

**Boundaries.** `app → features → server/services → server/db`, never upwards. UI folders cannot import
`@/server/*` (ESLint `no-restricted-imports`; `server-only` makes it a build error too). Features do not import
each other's `components/`. No barrel files.

**Where a new feature goes, end to end (example: "daily streak"):**

| Step | File                                               | Content                                                            |
| ---- | -------------------------------------------------- | ------------------------------------------------------------------ |
| 1    | `supabase/migrations/…_streaks.sql`                | column or table + RLS + index                                      |
| 2    | `src/server/db/streaks.ts`                         | `getStreak(userId)`, `bumpStreak(userId, day)` (single upsert)     |
| 3    | `src/server/services/streak.ts` + `.test.ts`       | rules: what counts as a day, timezone; returns `{ current, best }` |
| 4    | called from `finish` route / result page           | no new endpoint unless the client needs it                         |
| 5    | `src/features/progress/components/StreakBadge.tsx` | pure display, props in, no fetching                                |
| 6    | `track("streak_extended")`                         | analytics event                                                    |

Keep code feature-specific until a second caller exists; then move it to `components/ui` or `lib`.

## 3. Data model

| Table           | Columns (key ones)                                                                                                                                                           | Who writes             | RLS (select) |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ------------ |
| `profiles`      | `id uuid pk → auth.users`, `display_name`, `created_at`                                                                                                                      | user (own row)         | own row      |
| `sessions`      | `id`, `user_id`, `character_id`, `seconds`, `started_at`, `expires_at`, `finished_at`, `transcript`, `feedback`, `feedback_status`, `feedback_attempts`, `feedback_cost_usd` | service role           | own rows     |
| `usage_daily`   | `(user_id, day) pk`, `seconds`                                                                                                                                               | `reserve_voice_call`   | own rows     |
| `ip_daily`      | `(ip_hash, day) pk`, `calls` (salted hash, new every UTC day)                                                                                                                | `reserve_voice_call`   | none         |
| `subscriptions` | `user_id pk`, `stripe_customer_id`, `stripe_subscription_id`, `status`, `plan`, `current_period_end`, `trial_end`                                                            | webhook (service role) | own row      |
| `stripe_events` | `id pk` (Stripe event id), `type`, `received_at`                                                                                                                             | webhook                | none         |
| `spend_daily`   | `day pk`, `usd`, `free_usd` (the free calls' part of `usd`)                                                                                                                  | `reserve_voice_call`   | none         |

Index: `sessions (user_id, started_at desc)` for history and memory. Entitlement = `subscriptions.status in
('trialing','active') and current_period_end > now()`, computed in `services/entitlements.ts` only.

**Grants.** This project gives the API roles no table privileges by default, so every table the server writes
directly needs an explicit `grant … to service_role`. Guard tables are written only through `security definer`
functions; the server may read `ip_daily` and `spend_daily` (select only). `anon` and `authenticated` get nothing:
visitors read through our routes. An early migration had left them Supabase's default grants, which RLS limited to
their own rows but which still let a free visitor read a session's full report through the Data API; migration
`20261222100000_revoke_api_role_tables` removes them.

**Migrations.** `npx supabase migration new <name>` → write SQL → `npx supabase db push` (asks for approval) →
regenerate types. Additive changes only; destructive changes go in a separate, later migration.

## 4. Server vs client, API style

- **Client:** mic capture (AudioWorklet), the WebSocket to Gemini, audio playback, the jelly animation, the paywall UI.
- **Server:** everything involving secrets, caps, money or writes.
- **Route handlers** where a non-React caller exists or the response is not a form result (voice session, finish,
  Stripe webhook, health). **Server actions** for form-like mutations from our UI (link email, start checkout).
- All inputs are parsed with zod at the boundary; the schemas live next to the feature and are shared with the client.

## 5. Caching and rendering

Next 16.5 runs with `cacheComponents` (and partial prefetching) on, so rendering is dynamic by default and caching is opt-in.

- Static: landing, cast, legal pages. Dynamic: talk, result, anything that reads the user.
- Feedback is generated once per session and stored: the "cache" for repeated views and the guard against paying twice.
- No other caches until there is a measured need. Supabase-js talks HTTP (PostgREST), so there is no connection pool to manage.

## 6. Errors and resilience

- Services return `{ ok: true, … } | { ok: false, reason }` for expected outcomes (`cap_reached`, `not_entitled`,
  `spend_ceiling`, `provider_unavailable`); route handlers map them to 4xx/503 with a user-facing message key.
- Unexpected errors throw → logged once with `requestId` → `error.tsx` boundary per route group with a retry.
- External calls have an explicit timeout; one retry with backoff, and only for idempotent requests. The Stripe webhook is idempotent on `event.id`.
- Voice: if the socket drops, reconnect once (new token if needed); otherwise end the call gracefully and still
  produce feedback from the transcript so far.
- Mic denied → a designed state that explains how to allow it in this browser, plus a "type instead" fallback (v2).

## 7. Security

Threats specific to this product, and their mitigations:

| Threat                                                                  | Mitigation                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Free users run up the AI bill (scripted anonymous sign-ups, long calls) | One transaction checks and reserves seconds left today, 5 call starts per IP (IPv6 per /64) a day, and worst-case spend under `SPEND_CEILING_USD_DAILY`, free calls at most half of it (ADR 0013), before a token exists. No new anonymous user once the IP is used up. Feedback runs are refused past the ceiling. Token TTL = granted seconds + 30 s. Charged at mint, never refunded on hang-up (ADR 0009). Every reservation logged. |
| Leaking the Gemini key                                                  | The key never leaves the server; the browser gets a single-use ephemeral token.                                                                                                                                                                                                                                                                                                                                                          |
| Getting Plus without paying                                             | Plus is derived only from webhook-written `subscriptions` rows; the webhook signature is verified on the raw body; the success URL grants nothing. A returning Stripe customer gets no second trial. Checkout return URLs come from `APP_URL`, never the request's Host header.                                                                                                                                                          |
| Reading another user's transcripts                                      | RLS (own rows only) plus an ownership check in the service; session ids are UUIDs.                                                                                                                                                                                                                                                                                                                                                       |
| Prompt injection through the transcript into feedback                   | Structured output with a fixed schema, no tools, zod validation, rendered as plain text.                                                                                                                                                                                                                                                                                                                                                 |
| XSS / clickjacking                                                      | React escaping, no `dangerouslySetInnerHTML`, CSP, `frame-ancestors 'none'`.                                                                                                                                                                                                                                                                                                                                                             |
| Secrets in the repo                                                     | `.env*` ignored and unreadable by the agent; GitHub secret scanning and push protection.                                                                                                                                                                                                                                                                                                                                                 |

**Headers** (`next.config.ts`, built in `src/lib/security-headers.ts` from the env, on every response). The CSP lets
the browser connect only to our site, Supabase, `wss://generativelanguage.googleapis.com` and PostHog's ingestion
host (none of PostHog's scripts load). Forms and redirects may go only to Supabase, Google sign-in, Stripe Checkout
and the billing portal. It also sets `frame-ancestors 'none'`, `object-src 'none'` and `base-uri 'self'`. Scripts and
styles keep `'unsafe-inline'`: nonces need per-request rendering, which Partial Prerendering rules out, and the jelly
sets inline styles every frame. The browser runs zod `jitless`, so nothing probes for `eval`. Also sent:
`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and
`Permissions-Policy: microphone=(self), camera=(), geolocation=(), payment=()`. Vercel adds HSTS on HTTPS domains.

**Personal data.** Stored: email (after the paywall), transcripts, feedback. Never stored: audio. Transcripts are
deleted with the account (`on delete cascade`). Analytics never receives transcript text or email. `/privacy` tells
visitors all of this and must change together with it; the address for deletion requests is `CONTACT_EMAIL`.

## 8. Observability

- **Logs:** `src/lib/logger.ts` writes JSON lines (`time, level, event, requestId, …`) to stdout, which Vercel
  collects. Sensitive keys are redacted. Every AI call logs `{ provider, model, ms, inputTokens, outputTokens, costUsd }`.
- **Health:** `GET /api/health` checks the database; an external uptime ping can watch it.
- **Product analytics (PostHog):** event names are `object_action`, snake_case:

| Event                | Properties                                                               | Where                                             |
| -------------------- | ------------------------------------------------------------------------ | ------------------------------------------------- |
| `landing_viewed`     | none (PostHog adds the referrer)                                         | client, once the visitor agrees                   |
| `call_started`       | `character`, `is_anonymous`                                              | client, once the call is live                     |
| `call_ended`         | `character`, `seconds`, `ended_by: user\|cap\|error`                     | client                                            |
| `result_viewed`      | `character`, `status: ready\|too_short\|failed`                          | client                                            |
| `paywall_viewed`     | `source: result\|locked_character\|daily_cap\|direct`                    | client, free visitors only                        |
| `checkout_started`   | `plan: monthly\|yearly`                                                  | client                                            |
| `checkout_completed` | `plan`, `trial`                                                          | webhook (server), once the subscription is stored |
| `daily_cap_hit`      | `tier: free\|plus`, `reason: cap_reached\|month_cap_reached\|ip_limited` | client, when the card saying so is shown          |
| `ear_round_started`  | `contrast: ship_sheep\|light_right\|berry_very\|bed_bad`                 | client, when Bloop's Ear round starts             |
| `ear_round_finished` | `contrast`, `right`, `of` (counts of words)                              | client, on the Ear round's result                 |

The funnel to watch is `landing_viewed → call_started → result_viewed → paywall_viewed → checkout_completed`.
`BrowserEvents` in `src/lib/analytics-events.ts` is the source of truth: values are fixed words, numbers and booleans,
so free text does not compile. PostHog also reads the page's address into properties of its own, so `cleanProperties`
in `analytics.ts` filters every event before it is sent: addresses are cut to their route (`/result/<id>` names a private
call), and ad click ids, search words and unlisted properties are dropped. Of a link's campaign tags only `utm_source`,
`utm_medium` and `utm_campaign` pass, as one short word each. Automatic pageviews, autocapture, person profiles and
remote settings are off, and without `NEXT_PUBLIC_POSTHOG_KEY` nothing starts.

**Consent (ADR 0012):** the landing asks once, and until the visitor allows it PostHog stores and sends nothing. "No
thanks" also deletes the ids and stops `checkout_completed` for that visitor. `src/features/consent` holds the
question; `/privacy` lets people change the answer. The numbers cover only those who agreed.

**Joining a payment to its visit:** the paywall posts PostHog's random browser id, checkout stores it in the
subscription's metadata (`analytics_id`), and the webhook sends `checkout_completed` under it after the row is saved. Our
own user id never goes to PostHog. The call has a 3 s timeout and no retry, and cannot fail the webhook: a lost event
is cheaper than a lost subscription.

Session replay stays off until consent and masking are designed.

**Deferred, with the trigger that would bring each one in:** Sentry (the first paying users, or errors we cannot
reproduce from logs); OpenTelemetry tracing (more than one service); a log drain such as Axiom or Better Stack (when
Vercel's log retention is too short to debug a report).

## 9. Performance

- Budgets: landing JS < 120 kB gzip, LCP < 2.0 s on 4G mobile, the jelly at 60 fps on a mid-range phone (no layout
  reads in the animation loop; animate `transform` only).
- The talk screen loads the audio worklet and call code only after "Talk" is pressed.
- Fonts via `next/font` (self-hosted, `display: swap`), images via `next/image`.
- Voice latency target: < 800 ms from the end of the user's speech to the first audio back (mostly the provider; we add nothing in the audio path).

## 10. Environments and deployment

- **Local:** `npm run dev` with `.env.local`. **Preview:** each PR gets a Vercel preview (test keys).
  **Production:** every merge to `main` deploys through Vercel for GitHub. In this project Stripe stays in test mode everywhere.
- Env vars are validated by `src/lib/env.ts` on first use; missing ones fail loudly with every name listed.
- CI (GitHub Actions): typecheck, lint, format, unit tests, then build + Playwright. Pre-commit: lint-staged.
- **`main` is protected server-side** by the ruleset in `.github/rulesets/protect-main.json`: changes only through a
  PR, CI `check` must pass on an up-to-date branch, review threads resolved, merge commits only (no squash or rebase,
  so scoped commits survive), no force-push or deletion. Approvals are 0 because there is one engineer; admins may
  bypass only through a PR, never by pushing. Apply or update it with
  `gh api -X POST repos/{owner}/{repo}/rulesets --input .github/rulesets/protect-main.json` (needs a public repo or GitHub Pro).
- **Rollback:** Vercel "promote previous deployment" (instant); migrations are additive, so the old code still works.
- **Release check:** after each production deploy, run `E2E_BASE_URL=<url> npm run test:e2e`.

## 11. Scaling path (not built now)

The app is stateless and the audio bypasses our servers, so it scales with Vercel and Gemini quotas. The likely
bottlenecks, in order: Gemini cost per minute (swap the provider behind `VoiceProvider`, or move to a
speech-to-text + model + text-to-speech pipeline), Postgres counters under heavy concurrency (move rate limits to
Redis/Upstash), and the time feedback generation takes (move it to a queue if p95 goes over 10 s).

## 12. Tooling for agents

- `CLAUDE.md` + `.claude/rules/*` (path-scoped) guide the agent; `.claude/settings.json` permissions, the Bash
  sandbox and `.claude/hooks/guard-bash.mjs` **enforce**.
- Vendored skills: `frontend-design` (anthropics/skills, Apache-2.0), `web-design-guidelines`
  (vercel-labs/agent-skills, MIT; rules pinned by SHA-256). Custom: `verify`, `new-slice`. Agents: `ui-reviewer`, `security-reviewer`.
- MCP (`.mcp.json`): Playwright (pinned, isolated profile), Context7 (docs). The Supabase MCP is added
  read-only with `project_ref` once the project exists, for the dev project only.
