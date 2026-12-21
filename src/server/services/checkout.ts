import "server-only";
import type { PlusFriend } from "@/features/billing/offer";
import { plusPlans, TRIAL_DAYS, type PlanId } from "@/features/billing/plans";
import { logger } from "@/lib/logger";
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

/** Opens a Stripe Checkout page for Plus. The price comes from plans.ts, so there are no price ids to keep in sync. */
async function createCheckoutSession({
  userId,
  plan,
  friend,
  origin,
  analyticsId,
}: Buyer): Promise<string | null> {
  const { priceUsd, interval } = plusPlans[plan];
  const session = await stripeClient().checkout.sessions.create({
    mode: "subscription",
    client_reference_id: userId,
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
      trial_period_days: TRIAL_DAYS,
      metadata: { user_id: userId, plan, ...(analyticsId && { analytics_id: analyticsId }) },
    },
    success_url: `${origin}/plus/welcome?friend=${friend}`,
    cancel_url: `${origin}/plus?cancelled=1&friend=${friend}`,
  });
  return session.url;
}

/** Starts checkout for a visitor who doesn't have Plus yet. */
export async function startCheckout(
  buyer: Buyer,
  deps = { plan: planOf, create: createCheckoutSession },
): Promise<CheckoutStart> {
  if ((await deps.plan(buyer.userId)) === "plus") return { ok: false, reason: "already_plus" };
  try {
    const url = await deps.create(buyer);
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
