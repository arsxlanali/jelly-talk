-- One row per voice call (docs/architecture.md, data model), created when the voice token is minted, so feedback
-- can only be asked for a call the server actually started. The client sends the transcript once, at the end; the
-- feedback model's JSON is stored with it so the result screen can be opened again.

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  character_id text not null check (character_id in ('pip', 'sterling', 'bloop', 'miso')),
  -- The seconds the usage guards granted, and when the call's token stops working.
  seconds integer not null check (seconds > 0),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  finished_at timestamptz,
  transcript jsonb,
  feedback jsonb,
  feedback_status text not null default 'waiting'
    check (feedback_status in ('waiting', 'writing', 'ready', 'too_short', 'failed')),
  feedback_attempts smallint not null default 0 check (feedback_attempts between 0 and 3),
  feedback_cost_usd numeric(10, 6) not null default 0 check (feedback_cost_usd >= 0)
);

-- Lookups are by id (the primary key) with the owner checked alongside; a history index comes with call history.

alter table public.sessions enable row level security;

create policy "Visitors read their own calls"
  on public.sessions for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Claims a call's feedback for one model run: the owner only, at most 3 attempts, and only within 10 minutes of the
-- token expiring. One statement, so a double submit can't run the model twice. The first claim stores the
-- transcript; a retry after a failure keeps it, so the client can't swap the words after the call.
create function public.claim_call_feedback(p_session uuid, p_user uuid, p_transcript jsonb)
returns table (transcript jsonb, character_id text)
language sql
security definer
set search_path = ''
as $$
  update public.sessions s
  set transcript = coalesce(s.transcript, p_transcript),
      finished_at = coalesce(s.finished_at, now()),
      feedback_status = 'writing',
      feedback_attempts = s.feedback_attempts + 1
  where s.id = p_session
    and s.user_id = p_user
    and s.feedback_status in ('waiting', 'failed')
    and s.feedback_attempts < 3
    and now() < s.expires_at + interval '10 minutes'
  returning s.transcript, s.character_id;
$$;

-- Adds what a model call cost to today's spend, in one statement (the voice guard reads the same row).
create function public.add_spend(p_usd numeric)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.spend_daily (day, usd)
  values ((now() at time zone 'utc')::date, p_usd)
  on conflict (day) do update set usd = public.spend_daily.usd + excluded.usd;
$$;

revoke execute on function public.claim_call_feedback(uuid, uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.add_spend(numeric) from public, anon, authenticated;
grant execute on function public.claim_call_feedback(uuid, uuid, jsonb) to service_role;
grant execute on function public.add_spend(numeric) to service_role;
