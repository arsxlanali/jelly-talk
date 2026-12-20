import "server-only";
import type Stripe from "stripe";
import { z } from "zod";
import { planIdSchema } from "@/features/billing/plans";
import { saveSubscription, type SubscriptionRecord } from "@/server/db/subscriptions";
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
};

export const webhookDeps: WebhookDeps = {
  /** Events can arrive out of order, so the subscription is read again from Stripe rather than taken from the event. */
  latest: (id) => stripeClient().subscriptions.retrieve(id),
  save: saveSubscription,
};

/** Applies one verified Stripe event to the subscriptions table. */
export async function applyStripeEvent(event: IncomingEvent, deps = webhookDeps): Promise<Applied> {
  const ref = subscriptionRefSchema.safeParse(event.data.object);
  if (!SUBSCRIPTION_EVENTS.has(event.type) || !ref.success) return { ok: true, outcome: "ignored" };
  try {
    const record = toRecord(await deps.latest(ref.data.id));
    if (!record) return { ok: true, outcome: "not_ours" };
    const saved = await deps.save(record);
    return saved.ok ? { ok: true, outcome: "saved" } : { ok: false, cause: saved.cause };
  } catch (error) {
    return { ok: false, cause: String(error) };
  }
}
