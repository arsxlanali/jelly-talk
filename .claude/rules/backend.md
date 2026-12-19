---
paths:
  - "src/server/**"
  - "src/app/api/**"
  - "src/app/**/actions.ts"
---

# Backend

- Shape of a route handler: create a `requestId` → parse the input with zod (400 on failure) → get the user on the
  server (401) → call **one** service → map its result to a status → log the outcome once. No business logic in the handler.
- Services in `src/server/services` hold the rules (caps, entitlements, spend). They take plain inputs, return
  `{ ok: true, … } | { ok: false, reason }`, and call `src/server/db/*` for data. Unit-test them.
- `src/server/db/*` holds the only Supabase queries: one file per table, typed with the generated `types.ts`, and
  selecting named columns (never `*` for wide rows).
- External calls (Gemini, Stripe) get an explicit timeout (`AbortSignal.timeout`) and at most one retry with
  backoff, and only for idempotent requests. Log `{ provider, ms, tokens, costUsd }`.
- Webhooks and anything retried by a third party must be idempotent.
- Keep functions stateless: no module-level caches of user data (Vercel runs many instances).
- Next 16.5 has `cacheComponents` on: be explicit about what is dynamic; check `node_modules/next/dist/docs/`
  for the current caching APIs before using them.
