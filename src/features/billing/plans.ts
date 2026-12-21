import { z } from "zod";

/**
 * Plus pricing: the single source of truth for prices and the trial (AGENTS.md scope). The landing quotes these, and
 * the paywall and Stripe checkout read them, so a price is changed here and nowhere else.
 */
export const TRIAL_DAYS = 7;

/** "28 December": the first charge if checkout starts now (Stripe ends the trial TRIAL_DAYS after it starts). */
export function trialEndsOn(now: Date): string {
  const end = new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
  return end.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
}

/** Free tier: one call with Pip a day, this long. The client stops here; the voice token's expiry backs it up. */
export const FREE_CALL_SECONDS = 180;
/** How much free talk a visitor gets a day: one call. The server reserves it when the call starts. */
export const FREE_SECONDS_PER_DAY = FREE_CALL_SECONDS;

/** Plus: longer calls, and half an hour a day as fair use (live voice still costs us per minute). */
export const PLUS_CALL_SECONDS = 600;
export const PLUS_SECONDS_PER_DAY = 1800;

export const plusPlans = {
  /** Shown first: the better deal, and what most people should pick. */
  yearly: { priceUsd: 59.99, interval: "year" },
  monthly: { priceUsd: 12.99, interval: "month" },
} as const;

export const planIdSchema = z.enum(["yearly", "monthly"]);
export type PlanId = z.infer<typeof planIdSchema>;

/** "$59.99" */
export const formatUsd = (amount: number) => `$${amount.toFixed(2)}`;

/** What the yearly plan comes to per month, rounded to the cent: "$5.00". */
export const yearlyPerMonth = () => formatUsd(Math.round((plusPlans.yearly.priceUsd / 12) * 100) / 100);
