# 0010: Plus comes only from the Stripe webhook, priced from our own plans file

- **Status:** accepted
- **Date:** 2026-12-20

## Context

The paywall needs a working Stripe Checkout in test mode, and the paid state has to unlock something for real
(AGENTS.md). Two questions had real options: where the prices live, and what proves a visitor has paid.

## Decision

- **Prices are sent inline at checkout** (`price_data`) from `src/features/billing/plans.ts`, which already holds
  them for the landing and the paywall. No Price objects are created in the dashboard and no price ids are stored in
  env vars. Trade-off: Stripe makes a new Price object for every checkout, which clutters its reports. Acceptable in
  test mode; switch to `lookup_key`s before real money.
- **Only the webhook grants Plus.** The subscription carries `metadata.user_id` (the visitor's anonymous Supabase
  user) and `metadata.plan`. On `customer.subscription.created|updated|deleted` the webhook verifies the signature
  on the raw body, records `event.id` in `stripe_events` (a duplicate returns 200 and changes nothing), then
  **re-reads the subscription from Stripe** and upserts `subscriptions`, because events can arrive out of order. If
  applying fails, the event id is released and the 500 makes Stripe retry.
- **Entitlement is derived, not stored:** `isPlus = status in (trialing, active) and current_period_end > now`, in
  `services/entitlements.ts` only. If the database can't answer, the visitor is Free for that request.
- The success redirect grants nothing: `/plus/welcome` polls `GET /api/plan` until the server says Plus.
- Checkout refuses to open unless both Stripe keys are set: without the webhook secret a visitor could pay and never
  get Plus.

## Consequences

- Plus lives with the anonymous user in this browser. Restoring it on another device needs email sign-in (v2).
- Stripe's period end moved onto subscription items in the 2025 API versions; the webhook takes the latest item's
  `current_period_end`. Checked against the installed SDK (stripe 23.4, API `2026-12-16.endive`).
- Adaptive Pricing (a dashboard setting) shows local currency at checkout, e.g. PKR for a visitor in Pakistan, with a
  USD toggle. Kept on: the audience is global.
