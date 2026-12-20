import "server-only";
import Stripe from "stripe";
import { stripeEnv } from "@/lib/env";

let client: Stripe | undefined;

/** Stripe for the server: a 10 s timeout and one retry (the SDK adds idempotency keys, so retries are safe). */
export function stripeClient(): Stripe {
  client ??= new Stripe(stripeEnv().STRIPE_SECRET_KEY, { timeout: 10_000, maxNetworkRetries: 1 });
  return client;
}
