import "server-only";
import type { PlanId } from "@/features/billing/plans";
import { serviceClient } from "./client";

type DbFailure = { ok: false; reason: "database_unavailable"; cause: string };
const failure = (cause: string): DbFailure => ({ ok: false, reason: "database_unavailable", cause });

/** What decides entitlement: Stripe's status and when the paid (or trial) period ends. */
export type SubscriptionState = { status: string; currentPeriodEnd: Date };

/** The visitor's subscription, or null when they never subscribed. */
export async function readSubscription(
  userId: string,
): Promise<{ ok: true; subscription: SubscriptionState | null } | DbFailure> {
  const { data, error } = await serviceClient()
    .from("subscriptions")
    .select("status, current_period_end")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) return failure(error.message);
  return {
    ok: true,
    subscription: data && { status: data.status, currentPeriodEnd: new Date(data.current_period_end) },
  };
}

/** The visitor's Stripe customer, for the billing portal, or null when they never subscribed. */
export async function readStripeCustomer(
  userId: string,
): Promise<{ ok: true; customerId: string | null } | DbFailure> {
  const { data, error } = await serviceClient()
    .from("subscriptions")
    .select("stripe_customer_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) return failure(error.message);
  return { ok: true, customerId: data?.stripe_customer_id ?? null };
}

export type SubscriptionRecord = {
  userId: string;
  customerId: string;
  subscriptionId: string;
  status: string;
  plan: PlanId;
  currentPeriodEnd: Date;
  trialEnd: Date | null;
};

/** Writes Stripe's current view of a subscription: the webhook is the only caller. */
export async function saveSubscription(record: SubscriptionRecord): Promise<{ ok: true } | DbFailure> {
  const { error } = await serviceClient()
    .from("subscriptions")
    .upsert(
      {
        user_id: record.userId,
        stripe_customer_id: record.customerId,
        stripe_subscription_id: record.subscriptionId,
        status: record.status,
        plan: record.plan,
        current_period_end: record.currentPeriodEnd.toISOString(),
        trial_end: record.trialEnd?.toISOString() ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
  return error ? failure(error.message) : { ok: true };
}
