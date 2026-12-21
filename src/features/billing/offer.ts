import { cast, readyPlusCast, takesCalls, type CastId, type CharacterId } from "@/features/characters/cast";
import type { BrowserEvents } from "@/lib/analytics-events";
import { PLUS_CALL_SECONDS } from "./plans";

/** Who the paywall can be about: Pip is free. */
export type PlusFriend = Exclude<CastId, "pip">;
/** Which door led to the paywall; undefined when it isn't a new visit (back from Stripe, or still loading). */
export type Door = BrowserEvents["paywall_viewed"]["source"] | undefined;

/** What a learner gets out of each Plus friend, in one sentence. A friend can't be made callable without one. */
const promises: Record<Exclude<CharacterId, "pip">, string> = {
  sterling: "Rehearse the interview in English before it counts, and leave knowing what to say better.",
  miso: "Order the lunch and sort out the hotel desk in English, before the trip, when a slip costs nothing.",
};

/** The paywall's title and promise. They answer what the visitor just wanted: a report, more time, or a friend. */
export function offerFor(friend: PlusFriend, door: Door): { title: string; promise: string } {
  const { name } = cast[friend];
  if (door === "result")
    return {
      title: "Your full report is ready.",
      promise: "It’s from the call you just had, and it opens with Plus.",
    };
  if (door === "daily_cap")
    return {
      title: "Keep talking today.",
      promise: `Plus gives you more time now, up to ${PLUS_CALL_SECONDS / 60} minutes in one call.`,
    };
  if (!takesCalls(friend))
    return {
      title: `${name} is on the way.`,
      promise: `${name} can’t take calls yet. When they can, they join your Plus at no extra cost.`,
    };
  return { title: `Let ${name} out.`, promise: promises[friend] };
}

const readyNames = new Intl.ListFormat("en").format(readyPlusCast.map(({ name }) => name));

/** What Plus is, whichever door they came through: one line on a phone, so the button under the prices stays close. */
export const plusInOneLine = `${readyNames}, longer calls and full reports.`;
