---
paths:
  - "supabase/**"
  - "src/server/db/**"
---

# Database

- Every schema change is a new file from `npx supabase migration new <snake_name>`. Never edit a migration that has
  been pushed. Migrations are additive (add columns or tables; drop in a later, separate migration).
- Every table: `enable row level security` in the same migration, plus a policy per operation it needs. Default is
  deny. Users `select` their own rows (`auth.uid() = user_id`); writes to `subscriptions`, `usage_daily`,
  `spend_daily`, `stripe_events` are service-role only (no user policy).
- Columns: `snake_case`, `timestamptz` for times, `uuid` keys referencing `auth.users(id) on delete cascade`.
  Add `not null` and `check` constraints for real invariants.
- Index the columns you filter or sort by; say which query each index serves in a SQL comment.
- Counters that guard money (usage, spend) are updated in **one SQL statement** (`insert … on conflict … do update
set seconds = usage_daily.seconds + excluded.seconds`), not read-modify-write in TypeScript.
- After a migration: regenerate `src/server/db/types.ts` and run `npm run typecheck`.
- Seed data for the demo goes in `supabase/seed.sql`, with no real personal data.
- Applying migrations to a remote project needs the engineer's approval (`db push` asks); a remote reset is blocked.
