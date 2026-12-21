import "server-only";
import type Stripe from "stripe";
import { z } from "zod";
import { planIdSchema } from "@/features/billing/plans";
import { analyticsIdSchema } from "@/lib/analytics-events";
import { saveSubscription, type SubscriptionRecord } from "@/server/db/subscriptions";
import { sendCheckoutCompleted } from "./product-analytics";
import { stripeClient } from "./stripe-client";

/** The events that change who has Plus. Everything else Stripe sends is acknowledged and ignored. */
const SUBSCRIPTION_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
]);

const metadataSchema = z.object({ user_id: z.uuid(), plan: planIdSchema });
const subscriptionRefSchema = z.object({ object: z.literal("subscription"), id: z.string() });

/** The fields of a Stripe subscription the webhook reads. */
export type SubscriptionView = Pick<
  Stripe.Subscription,
  "id" | "customer" | "status" | "trial_end" | "metadata"
> & {
  items: { data: ReadonlyArray<Pick<Stripe.SubscriptionItem, "current_period_end">> };
};

/** What the webhook needs from a verified event: its type and the object it is about. */
export type IncomingEvent = { type: string; data: { object: unknown } };

/** The row to store, from Stripe's subscription; null when it isn't one of ours (no owner in its metadata). */
export function toRecord(subscription: SubscriptionView): SubscriptionRecord | null {
  const metadata = metadataSchema.safeParse(subscription.metadata);
  const periodEnds = subscription.items.data.map((item) => item.current_period_end);
  if (!metadata.success || periodEnds.length === 0) return null;
  const { customer } = subscription;
  return {
    userId: metadata.data.user_id,
    plan: metadata.data.plan,
    customerId: typeof customer === "string" ? customer : customer.id,
    subscriptionId: subscription.id,
    status: subscription.status,
    // Since the 2025 API versions the billing period lives on each item.
    currentPeriodEnd: new Date(Math.max(...periodEnds) * 1000),
    trialEnd: subscription.trial_end ? new Date(subscription.trial_end * 1000) : null,
  };
}

export type Applied = { ok: true; outcome: "ignored" | "not_ours" | "saved" } | { ok: false; cause: string };

type WebhookDeps = {
  latest: (subscriptionId: string) => Promise<SubscriptionView>;
  save: typeof saveSubscription;
  report: typeof sendCheckoutCompleted;
};

export const webhookDeps: WebhookDeps = {
  /** Events can arrive out of order, so the subscription is read again from Stripe rather than taken from the event. */
  latest: (id) => stripeClient().subscriptions.retrieve(id),
  save: saveSubscription,
  report: sendCheckoutCompleted,
};

/** Statuses in which a new subscription means a finished checkout, not a payment still pending or refused. */
const STARTED = new Set<SubscriptionRecord["status"]>(["trialing", "active"]);

/** Applies one verified Stripe event to the subscriptions table. */
export async function applyStripeEvent(event: IncomingEvent, deps = webhookDeps): Promise<Applied> {
  const ref = subscriptionRefSchema.safeParse(event.data.object);
  if (!SUBSCRIPTION_EVENTS.has(event.type) || !ref.success) return { ok: true, outcome: "ignored" };
  try {
    const subscription = await deps.latest(ref.data.id);
    const record = toRecord(subscription);
    if (!record) return { ok: true, outcome: "not_ours" };
    const saved = await deps.save(record);
    if (!saved.ok) return { ok: false, cause: saved.cause };
    // Only once Plus is stored. A subscription is created once and the route applies each event id once, so this
    // counts one checkout; reporting never throws, so it can't undo the save.
    if (event.type === "customer.subscription.created" && STARTED.has(record.status))
      await deps.report({
        plan: record.plan,
        trial: record.trialEnd !== null,
        analyticsId: analyticsIdSchema.safeParse(subscription.metadata.analytics_id).data,
      });
    return { ok: true, outcome: "saved" };
  } catch (error) {
    return { ok: false, cause: String(error) };
  }
}
