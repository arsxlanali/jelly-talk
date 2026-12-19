# Architecture

Full version: `docs/architecture.md`. These are the rules that apply to every change.

- **Layers, one direction only:** `src/app` (routes, thin) → `src/features/<domain>` (UI + client logic) →
  `src/server/services` (business rules) → `src/server/db` (Supabase queries). Nothing imports upwards.
- **UI never touches the data layer.** `src/components/**` and `src/features/**` cannot import `@/server/*`
  (ESLint `no-restricted-imports`). Reach the server through a route handler or a server action.
- Every file in `src/server/**` starts with `import "server-only";`.
- **Route handlers** for: the voice token, the Stripe webhook, session finish/feedback, health. **Server actions**
  for form-like mutations from our own UI (link email, start checkout). Validate the input with zod at the top of both.
- **Single sources of truth:** the cast lives in `src/features/characters/cast.ts`; prices and plan limits in
  `src/features/billing/plans.ts`; env in `src/lib/env.ts`; design tokens in `src/app/globals.css`. Never copy these values.
- No barrel `index.ts` files. Import with `@/…`.
- Feature folders do not import each other's `components/`. Move shared code to `src/components/ui` or `src/lib`
  only when a second caller exists.
- Expected failures (cap reached, not entitled, provider down) are **returned** as typed results from services;
  only bugs throw. Route handlers map results to HTTP status codes.
- Voice goes through the `VoiceProvider` interface (`src/features/voice/provider.ts`); nothing else knows it is Gemini.
- Next 16.5: `cacheComponents` is on. Read `node_modules/next/dist/docs/` before using a Next API you have not
  used in this repo; do not rely on memory of older Next versions.
