-- This project gives the API roles no table privileges by default, so the server's own role could not write the
-- `sessions` rows the voice route records (the guard tables never needed this: only security-definer functions touch
-- them). Grant the server exactly what src/server/db/sessions.ts runs, and nothing to anon or authenticated: visitors
-- read their results through our route, and the select-own RLS policy stays as a second fence.
grant select, insert, update on table public.sessions to service_role;
