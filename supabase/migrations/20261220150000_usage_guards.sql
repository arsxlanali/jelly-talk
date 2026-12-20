-- Usage guards for voice calls (docs/architecture.md, ADR 0005).
--
-- A voice token is minted only after one atomic reservation passes three checks: the visitor's free seconds today,
-- call starts from their IP today, and the global AI spend today. Seconds and cost are taken when the token is
-- minted, not when the call ends: Gemini tokens cannot be revoked, so a refund on "I hung up" would let a client keep
-- talking on a refunded token. The only refund is when no token was issued at all (release_voice_call).
--
-- Days are UTC. Only the service role calls these functions; the tables have no write policies.
-- Every lookup is by the full primary key (user or IP hash or nothing, plus the day), so the keys are the only indexes.

create table public.usage_daily (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  seconds integer not null default 0 check (seconds >= 0),
  primary key (user_id, day)
);

alter table public.usage_daily enable row level security;

create policy "Visitors read their own usage"
  on public.usage_daily for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- A salted hash that changes every day, never the address itself.
create table public.ip_daily (
  ip_hash text not null,
  day date not null,
  calls integer not null default 0 check (calls >= 0),
  primary key (ip_hash, day)
);

alter table public.ip_daily enable row level security;

create table public.spend_daily (
  day date primary key,
  usd numeric(12, 4) not null default 0 check (usd >= 0)
);

alter table public.spend_daily enable row level security;

-- Grants up to p_want_seconds, or says why not: 'cap_reached', 'ip_limited' or 'spend_ceiling'.
-- Rows are locked in one fixed order (spend, IP, user), so concurrent calls queue instead of deadlocking. The spend
-- row serialises every call start of the day; fine at this scale, and it is what makes the ceiling exact.
create function public.reserve_voice_call(
  p_user uuid,
  p_ip_hash text,
  p_want_seconds integer,
  p_min_seconds integer,
  p_user_cap_seconds integer,
  p_ip_cap_calls integer,
  p_usd_per_second numeric,
  p_ceiling_usd numeric
)
returns table (granted_seconds integer, usd numeric, reason text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_spent numeric;
  v_calls integer;
  v_used integer;
  v_grant integer;
  v_usd numeric;
begin
  insert into public.spend_daily (day) values (v_day) on conflict do nothing;
  select s.usd into v_spent from public.spend_daily s where s.day = v_day for update;

  insert into public.ip_daily (ip_hash, day) values (p_ip_hash, v_day) on conflict do nothing;
  select i.calls into v_calls from public.ip_daily i where i.ip_hash = p_ip_hash and i.day = v_day for update;

  insert into public.usage_daily (user_id, day) values (p_user, v_day) on conflict do nothing;
  select u.seconds into v_used from public.usage_daily u where u.user_id = p_user and u.day = v_day for update;

  v_grant := least(p_want_seconds, p_user_cap_seconds - v_used);
  if v_grant < p_min_seconds then
    return query select 0, 0::numeric, 'cap_reached';
    return;
  end if;

  if v_calls >= p_ip_cap_calls then
    return query select 0, 0::numeric, 'ip_limited';
    return;
  end if;

  v_usd := round(v_grant * p_usd_per_second, 4);
  if v_spent + v_usd > p_ceiling_usd then
    return query select 0, 0::numeric, 'spend_ceiling';
    return;
  end if;

  update public.spend_daily s set usd = s.usd + v_usd where s.day = v_day;
  update public.ip_daily i set calls = i.calls + 1 where i.ip_hash = p_ip_hash and i.day = v_day;
  update public.usage_daily u set seconds = u.seconds + v_grant where u.user_id = p_user and u.day = v_day;

  return query select v_grant, v_usd, null::text;
end;
$$;

-- Gives a reservation back when the provider never issued a token, so a provider outage does not eat the visitor's
-- free call. Never called for a call that started.
create function public.release_voice_call(p_user uuid, p_ip_hash text, p_seconds integer, p_usd numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
begin
  update public.spend_daily s set usd = greatest(0, s.usd - p_usd) where s.day = v_day;
  update public.ip_daily i set calls = greatest(0, i.calls - 1) where i.ip_hash = p_ip_hash and i.day = v_day;
  update public.usage_daily u
    set seconds = greatest(0, u.seconds - p_seconds)
    where u.user_id = p_user and u.day = v_day;
end;
$$;

-- Functions in public are executable by everyone by default; these spend money, so only the server may call them.
revoke execute on function public.reserve_voice_call(uuid, text, integer, integer, integer, integer, numeric, numeric)
  from public, anon, authenticated;
revoke execute on function public.release_voice_call(uuid, text, integer, numeric) from public, anon, authenticated;
grant execute on function public.reserve_voice_call(uuid, text, integer, integer, integer, integer, numeric, numeric)
  to service_role;
grant execute on function public.release_voice_call(uuid, text, integer, numeric) to service_role;
