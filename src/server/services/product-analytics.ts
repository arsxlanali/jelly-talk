import "server-only";
import type { CheckoutCompleted } from "@/lib/analytics-events";
import { analyticsEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

/** `analyticsId`: the browser's PostHog id carried through checkout; only a visitor who agreed to it has one. */
export type CompletedCheckout = CheckoutCompleted & { analyticsId: string | undefined };

/** Never hold the webhook longer than this for a statistic. */
const TIMEOUT_MS = 3000;

const productAnalyticsDeps = {
  env: analyticsEnv,
  fetch: (url: string, init: RequestInit) => fetch(url, init),
};

/**
 * Tells PostHog that a checkout really completed: the one event the server sends, through its HTTP capture API
 * (https://posthog.com/docs/api/capture). Without a key, or for a visitor who didn't agree to be measured, it does
 * nothing. It never throws and never retries: a lost
 * event costs a number on a chart, a failed webhook costs someone the Plus they paid for.
 */
export async function sendCheckoutCompleted(
  { analyticsId, plan, trial }: CompletedCheckout,
  deps = productAnalyticsDeps,
): Promise<void> {
  try {
    const { NEXT_PUBLIC_POSTHOG_KEY: key, NEXT_PUBLIC_POSTHOG_HOST: host } = deps.env();
    if (!key || !analyticsId) return;
    const response = await deps.fetch(new URL("/i/v0/e/", host).href, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        event: "checkout_completed",
        distinct_id: analyticsId,
        // The browser's events are anonymous too; without this PostHog would open a person profile for the payer.
        properties: { plan, trial, $process_person_profile: false },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) logger.warn("analytics_send_failed", { cause: `status ${response.status}` });
  } catch (error) {
    logger.warn("analytics_send_failed", { cause: String(error) });
  }
}
