import type Stripe from "stripe";
import { stripeEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { releaseStripeEvent, takeStripeEvent } from "@/server/db/stripe-events";
import { stripeClient } from "@/server/services/stripe-client";
import { applyStripeEvent } from "@/server/services/stripe-webhook";

const json = (body: unknown, status: number) => Response.json(body, { status });

/** Checks Stripe's signature against the exact bytes received: parsing the JSON first would break it. */
function verify(payload: string, signature: string | null): Stripe.Event | null {
  if (!signature) return null;
  try {
    return stripeClient().webhooks.constructEvent(payload, signature, stripeEnv().STRIPE_WEBHOOK_SECRET);
  } catch {
    return null;
  }
}

/**
 * Stripe's webhook: the only way Plus is granted or taken away. The event id is stored before it is applied, so a
 * retried delivery changes nothing; if applying fails the id is let go and the 500 makes Stripe retry.
 */
export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  const event = verify(await request.text(), request.headers.get("stripe-signature"));
  if (!event) {
    logger.info("stripe_webhook_rejected", { requestId, reason: "bad_signature" });
    return json({ error: "invalid_signature" }, 400);
  }

  const taken = await takeStripeEvent(event.id, event.type);
  if (!taken.ok) {
    logger.error("stripe_webhook_failed", { requestId, type: event.type, cause: taken.cause });
    return json({ error: "unavailable" }, 500);
  }
  if (!taken.fresh) return json({ received: true, duplicate: true }, 200);

  const applied = await applyStripeEvent(event);
  if (!applied.ok) {
    await releaseStripeEvent(event.id);
    logger.error("stripe_webhook_failed", { requestId, type: event.type, cause: applied.cause });
    return json({ error: "unavailable" }, 500);
  }
  logger.info("stripe_webhook_applied", { requestId, type: event.type, outcome: applied.outcome });
  return json({ received: true }, 200);
}
