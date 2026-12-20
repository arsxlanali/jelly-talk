import "server-only";
import { logger } from "@/lib/logger";
import { readSubscription, type SubscriptionState } from "@/server/db/subscriptions";

/** Stripe statuses that mean the visitor may use Plus right now. A trial counts; past_due and canceled do not. */
const PAID_STATUSES = new Set(["trialing", "active"]);

/** The one rule for Plus: a live status and a period that has not ended. */
export const isPlus = (subscription: SubscriptionState | null, now = new Date()): boolean =>
  subscription !== null && PAID_STATUSES.has(subscription.status) && subscription.currentPeriodEnd > now;

export type Plan = "free" | "plus";

/**
 * The visitor's plan, read on the server for every request that needs it. If the database can't say, the visitor
 * gets Free for this request: failing closed costs a paying user one refresh, failing open gives Plus away.
 */
export async function planOf(userId: string, deps = { read: readSubscription }): Promise<Plan> {
  const read = await deps.read(userId);
  if (!read.ok) {
    logger.error("entitlement_read_failed", { cause: read.cause });
    return "free";
  }
  return isPlus(read.subscription) ? "plus" : "free";
}
