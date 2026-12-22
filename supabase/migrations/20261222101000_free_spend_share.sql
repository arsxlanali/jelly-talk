-- Free calls get their own share of the daily spend ceiling, so free traffic can't lock paying members out.
--
-- Until now every call start, free or Plus, added its worst-case cost to the one spend_daily row and was refused once
-- that row reached the ceiling. A free start reserves $0.30 and an IP gets 5 a day, so a few addresses (each request
-- without a cookie is a new anonymous user) could fill a $5 ceiling, and Plus members then got "spend_ceiling" until
-- the next UTC day. Free starts are now also counted in spend_daily.free_usd and refused when that passes the free
-- share the server passes in; Plus is checked against the whole ceiling as before.
--
-- Both functions keep their old arguments in the same order and add one with a default, so they are dropped and
-- created again (a new overload would make every existing call ambiguous).

alter table public.spend_daily
  add column free_usd numeric(12, 4) not null default 0 check (free_usd >= 0);

-- The voice route reads the IP's starts today before it creates an anonymous user for a visitor without a cookie
-- (readIpCalls in src/server/db/usage.ts). Read only; the counters are still written by the functions below alone.
grant select on table public.ip_daily to service_role;

drop function public.reserve_voice_call(uuid, text, integer, integer, integer, integer, numeric, numeric, integer);

-- Grants up to p_want_seconds, or says why not: 'month_cap_reached', 'cap_reached', 'ip_limited' or 'spend_ceiling'.
-- Rows are locked in one fixed order (spend, IP, user), so concurrent calls queue instead of deadlocking.
-- p_free_ceiling_usd is set for free calls only: their share of the day's ceiling.
create function public.reserve_voice_call(
  p_user uuid,
  p_ip_hash text,
  p_want_seconds integer,
  p_min_seconds integer,
  p_user_cap_seconds integer,
  p_ip_cap_calls integer,
  p_usd_per_second numeric,
  p_ceiling_usd numeric,
  p_month_cap_seconds integer default null,
  p_free_ceiling_usd numeric default null
)
returns table (granted_seconds integer, usd numeric, reason text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_spent numeric;
  v_free_spent numeric;
  v_calls integer;
  v_used integer;
  v_month_left integer;
  v_grant integer;
  v_usd numeric;
begin
  insert into public.spend_daily (day) values (v_day) on conflict do nothing;
  select s.usd, s.free_usd into v_spent, v_free_spent from public.spend_daily s where s.day = v_day for update;

  insert into public.ip_daily (ip_hash, day) values (p_ip_hash, v_day) on conflict do nothing;
  select i.calls into v_calls from public.ip_daily i where i.ip_hash = p_ip_hash and i.day = v_day for update;

  insert into public.usage_daily (user_id, day) values (p_user, v_day) on conflict do nothing;
  select u.seconds into v_used from public.usage_daily u where u.user_id = p_user and u.day = v_day for update;

  v_grant := least(p_want_seconds, p_user_cap_seconds - v_used);

  -- The month is checked first: when it is used up, "come back tomorrow" would be wrong.
  if p_month_cap_seconds is not null then
    select p_month_cap_seconds - coalesce(sum(u.seconds), 0)::integer into v_month_left
      from public.usage_daily u
      where u.user_id = p_user and u.day >= date_trunc('month', v_day)::date;
    if v_month_left < p_min_seconds then
      return query select 0, 0::numeric, 'month_cap_reached';
      return;
    end if;
    v_grant := least(v_grant, v_month_left);
  end if;

  if v_grant < p_min_seconds then
    return query select 0, 0::numeric, 'cap_reached';
    return;
  end if;

  if v_calls >= p_ip_cap_calls then
    return query select 0, 0::numeric, 'ip_limited';
    return;
  end if;

  v_usd := round(v_grant * p_usd_per_second, 4);
  if v_spent + v_usd > p_ceiling_usd
    or (p_free_ceiling_usd is not null and v_free_spent + v_usd > p_free_ceiling_usd) then
    return query select 0, 0::numeric, 'spend_ceiling';
    return;
  end if;

  update public.spend_daily s
    set usd = s.usd + v_usd,
        free_usd = s.free_usd + case when p_free_ceiling_usd is null then 0 else v_usd end
    where s.day = v_day;
  update public.ip_daily i set calls = i.calls + 1 where i.ip_hash = p_ip_hash and i.day = v_day;
  update public.usage_daily u set seconds = u.seconds + v_grant where u.user_id = p_user and u.day = v_day;

  return query select v_grant, v_usd, null::text;
end;
$$;

drop function public.release_voice_call(uuid, text, integer, numeric);

-- Gives a reservation back when the provider never issued a token, so a provider outage does not eat the visitor's
-- free call. Never called for a call that started. p_free gives back the free share too, for a free call.
create function public.release_voice_call(
  p_user uuid,
  p_ip_hash text,
  p_seconds integer,
  p_usd numeric,
  p_free boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
begin
  update public.spend_daily s
    set usd = greatest(0, s.usd - p_usd),
        free_usd = case when p_free then greatest(0, s.free_usd - p_usd) else s.free_usd end
    where s.day = v_day;
  update public.ip_daily i set calls = greatest(0, i.calls - 1) where i.ip_hash = p_ip_hash and i.day = v_day;
  update public.usage_daily u
    set seconds = greatest(0, u.seconds - p_seconds)
    where u.user_id = p_user and u.day = v_day;
end;
$$;

-- They spend money, so only the server may call them (a new function starts executable by everyone).
revoke execute on function
  public.reserve_voice_call(uuid, text, integer, integer, integer, integer, numeric, numeric, integer, numeric)
  from public, anon, authenticated;
grant execute on function
  public.reserve_voice_call(uuid, text, integer, integer, integer, integer, numeric, numeric, integer, numeric)
  to service_role;
revoke execute on function public.release_voice_call(uuid, text, integer, numeric, boolean)
  from public, anon, authenticated;
grant execute on function public.release_voice_call(uuid, text, integer, numeric, boolean) to service_role;
