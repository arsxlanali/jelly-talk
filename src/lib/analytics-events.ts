import { z } from "zod";
import type { PlanId } from "@/features/billing/plans";
import type { CharacterId } from "@/features/characters/cast";
import type { SoundContrast } from "@/features/characters/sound-pairs";

/**
 * Every product event and exactly what it carries (docs/architecture.md §8). Values are fixed words, numbers and
 * booleans only: a property typed `string` here would let a transcript, an email or an id into PostHog.
 */
export type BrowserEvents = {
  landing_viewed: Record<string, never>;
  call_started: { character: CharacterId; is_anonymous: boolean };
  call_ended: { character: CharacterId; seconds: number; ended_by: "user" | "cap" | "error" };
  result_viewed: { character: CharacterId; status: "ready" | "too_short" | "failed" };
  /** `direct`: the account menu's "Get Plus", or the address typed in. */
  paywall_viewed: { source: "result" | "locked_character" | "daily_cap" | "direct" };
  checkout_started: { plan: PlanId };
  /** The refusals the voice route answers with 429. */
  daily_cap_hit: { tier: "free" | "plus"; reason: "cap_reached" | "month_cap_reached" | "ip_limited" };
  /** Bloop's Ear round: which pair of sounds, and how many of the round's words the ear got. */
  ear_round_started: { contrast: SoundContrast["id"] };
  ear_round_finished: { contrast: SoundContrast["id"]; right: number; of: number };
};

/** Sent by the Stripe webhook, never by the browser: only a stored subscription proves a checkout. */
export type CheckoutCompleted = { plan: PlanId; trial: boolean };

export const POSTHOG_HOST = "https://us.i.posthog.com";

/**
 * PostHog's random id for this browser. It travels through checkout so the payment joins the visit that led to it.
 * We never identify anyone, so it is always a UUID; anything else is not ours to pass on.
 */
export const analyticsIdSchema = z.uuid();
