# 0011: Give Plus a monthly pool of voice minutes, not half an hour a day

- **Status:** accepted
- **Date:** 2026-12-21

## Context

Plus allowed 30 live minutes a day. Live voice is planned at ~$0.075 a minute (Gemini Live re-bills the context every
turn; ADR 0009 reserves at $0.10), so a learner who used it all would cost ~$67 a month. The yearly plan
($59.99) recognises ~$5 a month and the monthly plan $12.99. The more a paying learner practised, the more we lost
(stress model in the product research pack, `docs/business/strategy-and-economics.md`).

For comparison: Verbi caps sessions (its users complained about a 3-minute limit, then got 10-minute sessions);
Duolingo's Video Call runs ~1–3 minutes a call.

## Decision

- **Plus = 120 minutes a month, up to 15 a day, each call up to 10.** Constants in `src/features/billing/plans.ts`.
- **One reservation, one more check.** `reserve_voice_call` takes an optional `p_month_cap_seconds`. After locking
  today's usage row, it sums the user's `usage_daily` seconds since the 1st of the UTC month. No new table: the
  `(user_id, day)` primary key covers the range. Free passes null, so nothing changes for it.
- **The month is checked before the day**, and refuses with its own reason, `month_cap_reached`, so the call screen can
  say "They come back on 1 January" instead of a wrong "tomorrow".

## Consequences

- Worst case for a full pool is ~$9 a month at the planning cost (~$12 at the reserved worst case). That covers the
  monthly plan, but not yet the yearly plan's ~$5 a month at full use. Most learners won't use the whole pool, and
  the next step is to measure real billed cost per minute and add cheaper practice without live voice (e.g. replaying
  a saved fix) before tuning the numbers.
- The pool resets on the 1st of the month (UTC), not on the billing date. That is simpler, and a learner who
  subscribes on the 25th gets a short first month. Moving to billing periods needs the subscription's
  `current_period_start` in the reservation.
- Existing Plus test subscribers are not migrated: the limits are read at each call start.
