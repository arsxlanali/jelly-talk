import "server-only";
import { readStripeCustomer } from "@/server/db/subscriptions";
import { logger } from "@/lib/logger";
import { stripeClient } from "./stripe-client";

export type PortalStart = { ok: true; url: string } | { ok: false; reason: "not_subscribed" | "unavailable" };

type Owner = { userId: string; origin: string; requestId: string };

async function createPortalSession(customer: string, returnUrl: string): Promise<string> {
  const session = await stripeClient().billingPortal.sessions.create({ customer, return_url: returnUrl });
  return session.url;
}

/**
 * Opens Stripe's billing portal (cancel, change card, invoices) for the visitor's own Stripe customer, read from their
 * subscription row: the customer id never comes from the browser. Stripe needs the portal settings saved once in the
 * Dashboard before it will create a session.
 */
export async function openBillingPortal(
  { userId, origin, requestId }: Owner,
  deps = { customer: readStripeCustomer, create: createPortalSession },
): Promise<PortalStart> {
  const found = await deps.customer(userId);
  if (!found.ok) {
    logger.error("billing_portal_failed", { requestId, cause: found.cause });
    return { ok: false, reason: "unavailable" };
  }
  if (!found.customerId) return { ok: false, reason: "not_subscribed" };
  try {
    const url = await deps.create(found.customerId, `${origin}/plus`);
    logger.info("billing_portal_opened", { requestId });
    return { ok: true, url };
  } catch (error) {
    logger.error("billing_portal_failed", { requestId, cause: String(error) });
    return { ok: false, reason: "unavailable" };
  }
}
