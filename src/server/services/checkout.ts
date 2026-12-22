import "server-only";
import type { PlusFriend } from "@/features/billing/offer";
import { plusPlans, TRIAL_DAYS, type PlanId } from "@/features/billing/plans";
import { logger } from "@/lib/logger";
import { readStripeCustomer } from "@/server/db/subscriptions";
import { planOf } from "./entitlements";
import { stripeClient } from "./stripe-client";

export type CheckoutStart = { ok: true; url: string } | { ok: false; reason: "already_plus" | "unavailable" };

type Buyer = {
  userId: string;
  plan: PlanId;
  /** Who they came for: the pages Stripe sends them back to are about this friend. */
  friend: PlusFriend;
  origin: string;
  requestId: string;
  /** The browser's PostHog id, so the webhook can join the payment to the visit that led to it. */
  analyticsId?: string | undefined;
};

/**
 * Opens a Stripe Checkout page for Plus. The price comes from plans.ts, so there are no price ids to keep in sync.
 * A visitor who has subscribed before comes back as the same Stripe customer, without a second free trial.
 */
async function createCheckoutSession(
  { userId, plan, friend, origin, analyticsId }: Buyer,
  customerId: string | null,
): Promise<string | null> {
  const { priceUsd, interval } = plusPlans[plan];
  const session = await stripeClient().checkout.sessions.create({
    mode: "subscription",
    client_reference_id: userId,
    ...(customerId && { customer: customerId }),
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: Math.round(priceUsd * 100),
          recurring: { interval },
          product_data: { name: "Jelly Talk Plus" },
        },
      },
    ],
    // The webhook reads the owner from the subscription itself, so it needs nothing from this session.
    subscription_data: {
      ...(!customerId && { trial_period_days: TRIAL_DAYS }),
      metadata: { user_id: userId, plan, ...(analyticsId && { analytics_id: analyticsId }) },
    },
    success_url: `${origin}/plus/welcome?friend=${friend}`,
    cancel_url: `${origin}/plus?cancelled=1&friend=${friend}`,
  });
  return session.url;
}

/**
 * Starts checkout for a visitor who doesn't have Plus yet. The trial is for a first subscription only: a stored
 * customer means this visitor subscribed before (only the webhook writes it), and cancelling to start a new trial
 * every week would give Plus away. If the record can't be read, no checkout opens rather than one with a trial.
 */
export async function startCheckout(
  buyer: Buyer,
  deps = { plan: planOf, customer: readStripeCustomer, create: createCheckoutSession },
): Promise<CheckoutStart> {
  if ((await deps.plan(buyer.userId)) === "plus") return { ok: false, reason: "already_plus" };
  const found = await deps.customer(buyer.userId);
  if (!found.ok) {
    logger.error("checkout_failed", { requestId: buyer.requestId, cause: found.cause });
    return { ok: false, reason: "unavailable" };
  }
  try {
    const url = await deps.create(buyer, found.customerId);
    if (url) {
      logger.info("checkout_started", { requestId: buyer.requestId, plan: buyer.plan });
      return { ok: true, url };
    }
    logger.error("checkout_failed", { requestId: buyer.requestId, cause: "no checkout url" });
  } catch (error) {
    logger.error("checkout_failed", { requestId: buyer.requestId, cause: String(error) });
  }
  return { ok: false, reason: "unavailable" };
}
