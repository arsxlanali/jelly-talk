"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { plusFriendOf } from "@/features/billing/offer";
import { planIdSchema } from "@/features/billing/plans";
import { analyticsIdSchema } from "@/lib/analytics-events";
import { openBillingPortal } from "@/server/services/billing-portal";
import { startCheckout } from "@/server/services/checkout";
import { currentVisitor } from "@/server/services/visitor";

/** Where Stripe sends the visitor back: this deployment, as the request reached it. */
async function originOf(): Promise<string> {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost:3000";
  const protocol = list.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}

/**
 * The paywall's form: opens Stripe Checkout for the chosen plan. Paying is tied to the visitor's anonymous user, so
 * a visitor who has never called gets one here. Nothing is granted on return: only the webhook grants Plus.
 */
export async function checkout(formData: FormData) {
  const requestId = crypto.randomUUID();
  // Kept through Stripe and back, so whoever they came for is still there on every way out of here.
  const friend = plusFriendOf(formData.get("friend"));
  const failed = `/plus?error=checkout&friend=${friend}`;
  const plan = planIdSchema.safeParse(formData.get("plan"));
  if (!plan.success) redirect(failed);

  const visitor = await currentVisitor();
  if (!visitor.ok) redirect(failed);

  const start = await startCheckout({
    userId: visitor.userId,
    plan: plan.data,
    friend,
    origin: await originOf(),
    requestId,
    // Anything that isn't a PostHog id is dropped: a statistic never stands between a learner and paying.
    analyticsId: analyticsIdSchema.safeParse(formData.get("analytics_id")).data,
  });
  if (start.ok) redirect(start.url);
  redirect(start.reason === "already_plus" ? `/plus/welcome?friend=${friend}` : failed);
}

/** "Manage or cancel Plus": Stripe's billing portal for the visitor's own subscription, back to /plus afterwards. */
export async function manageBilling() {
  const requestId = crypto.randomUUID();
  const visitor = await currentVisitor();
  if (!visitor.ok) redirect("/plus?billing=failed");

  const portal = await openBillingPortal({ userId: visitor.userId, origin: await originOf(), requestId });
  if (portal.ok) redirect(portal.url);
  redirect("/plus?billing=failed");
}
