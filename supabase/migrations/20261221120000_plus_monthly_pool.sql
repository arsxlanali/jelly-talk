-- Plus gets a monthly pool of voice seconds on top of its daily ceiling (ADR 0011).
--
-- At 30 Plus minutes a day, a heavy user could cost ~$67 a month in live voice against ~$5 a month from the yearly
-- plan. reserve_voice_call now also takes an optional month cap: the seconds the user has reserved since the start of
-- the UTC month (summed from usage_daily, no new table) count against it. Free passes null and is unchanged.
--
-- The month sum is read after today's usage row is locked, so two call starts by the same user still queue and can't
-- both spend the last minutes. Under read committed each statement sees rows committed before it began, so the
-- second start's sum includes the first one's seconds.

drop function public.reserve_voice_call(uuid, text, integer, integer, integer, integer, numeric, numeric);

-- Grants up to p_want_seconds, or says why not: 'month_cap_reached', 'cap_reached', 'ip_limited' or 'spend_ceiling'.
-- Rows are locked in one fixed order (spend, IP, user), so concurrent calls queue instead of deadlocking.
create function public.reserve_voice_call(
  p_user uuid,
  p_ip_hash text,
  p_want_seconds integer,
  p_min_seconds integer,
  p_user_cap_seconds integer,
  p_ip_cap_calls integer,
  p_usd_per_second numeric,
  p_ceiling_usd numeric,
  p_month_cap_seconds integer default null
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
  v_month_left integer;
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

-- It spends money, so only the server may call it (as before; a new function starts executable by everyone).
revoke execute on function public.reserve_voice_call(uuid, text, integer, integer, integer, integer, numeric, numeric, integer)
  from public, anon, authenticated;
grant execute on function public.reserve_voice_call(uuid, text, integer, integer, integer, integer, numeric, numeric, integer)
  to service_role;
