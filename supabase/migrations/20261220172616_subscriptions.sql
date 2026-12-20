-- Plus subscriptions, written only by the Stripe webhook. Entitlement is derived from this row (status and period
-- end), never from the checkout redirect or anything the browser says.
create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null,
  stripe_subscription_id text not null unique,
  status text not null,
  plan text not null check (plan in ('yearly', 'monthly')),
  current_period_end timestamptz not null,
  trial_end timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;
create policy "subscriptions: read own" on public.subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);

-- Every Stripe event id we have taken: Stripe retries deliveries, and the same event must apply once.
create table public.stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);
alter table public.stripe_events enable row level security;

-- The project grants API roles nothing by default (see 20261220170547): give the server role what the webhook and
-- the entitlement check run, and nothing to anon or authenticated.
grant select, insert, update on table public.subscriptions to service_role;
grant select, insert, delete on table public.stripe_events to service_role;
