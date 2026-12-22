# 0013: Free calls get half of the daily spend ceiling

- **Status:** accepted
- **Date:** 2026-12-22

## Context

One daily ceiling (`SPEND_CEILING_USD_DAILY`) covers every voice call and every feedback run, and each call reserves
its worst case at mint (ADR 0009). The security audit of 22 Dec 2026 showed what this does to paying users: anonymous
sign-ups cost nothing, and each IP gets 5 free call starts, so about four IPs (or one IPv6 /64 split into four
addresses) could fill the ceiling with free calls before lunch. From then on Plus users, who pay, get
`spend_ceiling` too.

## Options

- **A. One ceiling, as before.** Simple, but free traffic decides whether paying users can talk.
- **B. Two env vars, a free ceiling and a Plus ceiling.** Flexible, but two numbers to keep in step and a Plus
  budget that sits idle on a quiet day.
- **C. One ceiling, with free calls held to a fixed share of it.** Free spend is counted on its own
  (`spend_daily.free_usd`) and a free call is refused once it would pass half the ceiling. Plus calls still count
  against the whole ceiling, so on a day with no free traffic Plus can use all of it.

## Decision

**C**, with the share at 50 % (`FREE_SHARE_OF_CEILING` in `services/voice-call.ts`). Both checks run in the same
`reserve_voice_call` transaction as before, so two requests can't both slip under either limit. Feedback runs are
checked against the whole ceiling before the model is called.

Two guards that feed it changed with it:

- **Per-IP counting uses the /64 for IPv6.** A home or mobile connection gets a whole /64, so counting exact addresses
  gave one person millions of "IPs". IPv4 stays per address; an IPv4-mapped IPv6 address counts as its IPv4.
- **A new anonymous user is made only when the IP still has call starts left.** Before, every refused request still
  created a user.

## Consequences

- Plus always keeps at least half of the day's budget. Free visitors are refused earlier on a busy day: that is the
  intended trade.
- The share is a constant, not an env var: change it with a commit and a reason, as for the other plan limits.
- The worst-case price per minute (ADR 0009) is still a fixed estimate. A scripted client that sends large text turns
  inside a call can cost more than that estimate; that finding is open (see `docs/DEVLOG.md`).
