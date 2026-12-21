-- The talk screen now says when a visitor's minutes are used up before they set up a call (readMonthUsage in
-- src/server/db/usage.ts), so the server's own role reads usage_daily directly. Until now only the security-definer
-- functions touched it, and this project gives the API roles no table privileges by default. Read only: seconds are
-- still written by reserve_voice_call and release_voice_call alone. Nothing for anon or authenticated.
grant select on table public.usage_daily to service_role;
