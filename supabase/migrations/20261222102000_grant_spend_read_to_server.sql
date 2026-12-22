-- The feedback route now reads today's spend before it pays for a model run (readSpendToday in
-- src/server/db/usage.ts): feedback ran outside the voice reservation and never checked the ceiling. Read only; spend
-- is still written by the security-definer functions alone. Nothing for anon or authenticated.
grant select on table public.spend_daily to service_role;
