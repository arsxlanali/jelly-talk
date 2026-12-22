-- Visitors never read these tables directly: every read goes through our own routes, which decide what a visitor may
-- see (a free visitor's result comes back without the Plus report). Until now that held only because the hosted
-- project gives the API roles no table privileges by default, a dashboard setting the repository can't see. On a
-- project with the default grants on, the select-own policies would let anyone with the public anon key and their own
-- anonymous JWT read sessions.feedback.report through PostgREST, which skips the paywall. Revoking here makes the rule
-- part of the schema. The RLS policies stay as a second fence; service_role keeps the grants the earlier migrations gave.
revoke all on table
  public.sessions,
  public.usage_daily,
  public.subscriptions,
  public.ip_daily,
  public.spend_daily,
  public.stripe_events
from anon, authenticated;
