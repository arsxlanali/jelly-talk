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

/**
 * Plus: longer calls from a monthly pool, with a daily ceiling so one day can't drain it. Live voice costs us per
 * minute: at ~$0.075/min a full pool is ~$9 a month, where half an hour a day was ~$67 against ~$5 a month from the
 * yearly plan (ADR 0011).
 */
export const PLUS_CALL_SECONDS = 600;
/** A Miso scene is short by design: the scene, the replay and a goodbye fit in five minutes (miso-travel.md). */
export const MISO_CALL_SECONDS = 300;
export const PLUS_SECONDS_PER_DAY = 900;
export const PLUS_SECONDS_PER_MONTH = 7200;

/** "1 January": the day the monthly pool comes back. Months are UTC, as in the reservation. */
export function poolReturnsOn(now: Date): string {
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return first.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
}

/** Which of a visitor's own limits is used up: today's minutes, or the month's. */
export const minutesCapSchema = z.enum(["cap_reached", "month_cap_reached"]);
export type MinutesCap = z.infer<typeof minutesCapSchema>;

/** "05:00": when today's minutes come back on the visitor's own clock. Days are UTC, as in the reservation. */
export function dayReturnsAt(now: Date, timeZone?: string): string {
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  const time = next.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone });
  return time === "00:00" ? "midnight" : time;
}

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
