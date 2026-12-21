# Slice: analytics funnel (PostHog)

Status: built on `feat/analytics-funnel`, 21 December 2026; still to do: one live walk-through with a real PostHog key.
Changed while building, each explained in `docs/DEVLOG.md`: the slim SDK build, `person_profiles: "never"`, a fourth
paywall source (`direct`), an allowlist on outgoing properties, and `instrumentation-client.ts` in `src/`.
This plan is self-contained: read `CLAUDE.md`, `AGENTS.md` and `.claude/rules/` first, then this.

## Goal

Every step of the one journey lands in PostHog, so the funnel can be measured: land → call → result → paywall →
checkout → paid. It is in AGENTS.md "Scope agreed" ("PostHog funnel") and is the one agreed scope item not built yet.
Today nothing is tracked: there is no `src/lib/analytics.ts`, no `track()` and no PostHog package.

## Decisions already made by the engineer

- **Browser SDK: `posthog-js`** (chosen over a no-SDK `/api/events` route). It is a new dependency (~50 kB gzip, over
  the frontend rule's 30 kB budget): this choice is the sign-off; say so in the commit body.
- **No `posthog-node`:** the single server event goes through PostHog's HTTP capture API with plain `fetch`.

## Acceptance

- Events and properties (names from `docs/architecture.md` → "Product analytics"; update that table where this plan
  moves an event):

  | Event                | Properties                                           | Where                         |
  | -------------------- | ---------------------------------------------------- | ----------------------------- |
  | `landing_viewed`     | none (PostHog adds `$referrer` itself)               | client, landing page          |
  | `call_started`       | `character`, `is_anonymous`                          | client, when the call is live |
  | `call_ended`         | `character`, `seconds`, `ended_by: user\|cap\|error` | client                        |
  | `result_viewed`      | `character`, `status: ready\|too_short\|failed`      | client, result screen         |
  | `paywall_viewed`     | `source: result\|locked_character\|daily_cap`        | client                        |
  | `checkout_started`   | `plan: monthly\|yearly`                              | client, on paywall submit     |
  | `checkout_completed` | `plan`, `trial: boolean`                             | **server, Stripe webhook**    |
  | `daily_cap_hit`      | `tier: free\|plus`, `reason` (the 429 reason enum)   | client, from the 429 reason   |

- **Never** in an event: transcripts, fixes, best sentence, speaking range/level, job role or job ad, emails, names,
  Stripe ids, Supabase user ids, free text of any kind (`.claude/rules/security.md`). Properties are typed enums,
  numbers or booleans only.
- Without `NEXT_PUBLIC_POSTHOG_KEY` (local dev, CI, e2e), PostHog is never initialised, `track()` is a no-op, and
  there are zero console errors.
- **Autocapture off and session replay off.** Replay would record transcripts on screen; architecture.md says
  "Session replay stays off until consent and masking are designed".

## How

1. **`instrumentation-client.ts`** at the project root (Next 15.3+ pattern from the PostHog Next.js docs; check
   `node_modules/next/dist/docs/` for `instrumentation-client` in Next 16.5 before writing it):
   `posthog.init(key, { api_host, defaults: "2026-08-30", autocapture: false, disable_session_recording: true,
person_profiles: "identified_only" })`, only when the key is set. Verify these option names against the installed
   `posthog-js` types (Context7 `/websites/posthog` or `node_modules/posthog-js`) — do not trust this list blindly.
2. **`src/lib/env.ts`:** read `NEXT_PUBLIC_POSTHOG_KEY` and `NEXT_PUBLIC_POSTHOG_HOST` (both optional; `.env.example`
   already names them, host default `https://us.i.posthog.com`).
3. **`src/lib/analytics.ts`:** one event map type (`{ call_started: { character: CharacterId; is_anonymous:
boolean }; … }`) and `track<E extends keyof EventMap>(event: E, props: EventMap[E])`, so a misspelt event or an
   extra free-text property fails to compile. No-op without the key. Unit-test it (mock `posthog-js`).
4. **Call sites** (keep each to one line; find the exact spots):
   - landing: `src/app/page.tsx` / `src/app/landing-story.tsx` (a small client leaf with a mount effect)
   - call: `src/features/voice/hooks/use-live-call.ts` (started when live; ended with seconds and `ended_by`;
     the cap 429 reasons → `daily_cap_hit`)
   - result: `src/features/feedback/hooks/use-call-result.ts` or the result page client component
   - paywall: `src/features/billing/components/paywall.tsx` (`paywall_viewed` with its source,
     `checkout_started` on submit)
5. **Linking payment to the same person** without sending our user id to PostHog:
   - the paywall form posts the browser's `posthog.get_distinct_id()` as a hidden field;
   - `src/app/plus/actions.ts` validates it with zod (short string, max ~200 chars, no spaces) and passes it to the
     checkout service, which puts it in the Checkout Session `metadata` (check the Stripe API docs for where
     subscription-mode metadata lands on the event the webhook handles);
   - the webhook service, after the subscription row is written (never before, never failing the webhook because
     of analytics), sends `checkout_completed` via `POST {host}/i/v0/e/` with `{ api_key, event, distinct_id,
properties }`, `AbortSignal.timeout(3000)`, no retry, one `logger` line on failure. If the id is missing, use a
     random UUID with `$process_person_profile: false`.
   - Webhooks are retried by Stripe: only send on the first application of an `event.id` (the existing idempotency
     record decides).
6. **CSP:** if the app sets `connect-src` (search `next.config.ts` and `src/proxy.ts`), add the PostHog host.

## Tests

- Unit: `track()` no-op without the key; event map compile-time guard (a `// @ts-expect-error` case); the action
  rejects a malformed distinct id; the webhook sends `checkout_completed` once, skips without a key, and still
  succeeds when PostHog times out or returns 500.
- E2E: with a fake key in the e2e env, route `**/i/v0/e/**`, `**/e/**`, `**/flags/**` and `**/decide/**` to 200,
  walk land → mocked call → result → paywall, and assert the event names seen and that no captured payload contains
  transcript text. Make sure existing e2e still run with no key.
- Verify skill: `npm run check`, `npm run build`, `npm run test:e2e`, browser at 375 and 1280 with zero console errors.
- With a real key (the engineer adds it to `.env.local` and Vercel): one live walk-through and the events visible in
  PostHog's activity view.

## Commits

1. `feat(lib): add a typed track() over posthog-js`
2. `feat(talk): track the call and result funnel`
3. `feat(billing): track the paywall, checkout and its completion`
4. `docs(architecture): update the analytics event table`

Ask before installing `posthog-js` if this session has not been given that approval in chat; then `npm install
posthog-js`. One PR, merge commit, CI green before merge. Log any problem hit in `docs/DEVLOG.md`.
