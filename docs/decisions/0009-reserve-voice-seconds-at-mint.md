# 0009: Charge voice seconds when the token is minted, not when the call ends

- **Status:** accepted
- **Date:** 2026-12-20

## Context

Voice had to stay off on the public production URL (ADR 0005) until free use was capped, because live voice costs
~$0.05–0.10 a minute and anyone with the link could run up the bill. The architecture first planned to count a
call's seconds on the server when the call finished (`now − started_at`).

That doesn't hold with Gemini ephemeral tokens: once minted, a token can't be revoked. A client can report "finished"
straight away, get its seconds back and keep talking on the same token until it expires, then do it again. Anything
counted at the end is counted on the client's word.

## Decision

- **Reserve at mint.** `POST /api/voice/session` calls one Postgres function, `reserve_voice_call`, which checks and
  reserves everything in one transaction: the visitor's free seconds today, call starts from their IP today, and the
  day's worst-case AI spend against `SPEND_CEILING_USD_DAILY`. The token is minted for exactly the seconds granted
  and expires 30 s after them.
- **No refund on hang-up.** A call that ends early still used its reservation. The one refund is when the provider
  never issued a token (`release_voice_call`), so an outage doesn't eat the free call.
- **Worst-case cost.** Spend is reserved at $0.10/min, the top of the estimate, so the ceiling is a real ceiling.
- **Every visitor is a user.** The route gets the Supabase user from the session cookie or signs in anonymously
  (ADR 0002), in the route itself: route handlers can write cookies, so there's no `proxy.ts`. Next 16 calls proxy
  a last resort (`node_modules/next/dist/docs/messages/middleware-to-proxy.md`).
- **Per IP, hashed.** Five call starts a day per IP, keyed by a salted SHA-256 that changes every UTC day. The IP is
  the leftmost `X-Forwarded-For`, which Vercel overwrites to prevent spoofing (vercel.com/docs/headers/request-headers).
- The functions are `security definer`, with execute revoked from `anon` and `authenticated`: only the server can
  spend.

## Consequences

- Free means one 3-minute call a day, which is what the landing promises. Hanging up after a minute doesn't give
  the other two back. Plus (next slice) gets its own, larger allowance through the same function.
- Every call start in a day takes the same spend row lock. Fine at this scale; the scaling path is a sharded counter
  or a Redis budget.
- `VOICE_ENABLED` stays as a kill switch. Production can turn it on once the migration is applied and the guard env
  (`SPEND_CEILING_USD_DAILY`, `IP_HASH_SALT`, the Supabase keys) is set.
