import {
  cast,
  castIdSchema,
  readyPlusCast,
  takesCalls,
  type CastId,
  type CharacterId,
} from "@/features/characters/cast";
import type { BrowserEvents } from "@/lib/analytics-events";
import { PLUS_CALL_SECONDS } from "./plans";

/** Who the paywall can be about: Pip is free. */
export type PlusFriend = Exclude<CastId, "pip">;

/** The friend whose "Unlock" brought them, from an address or a form (untrusted): Pip or anything else is Sterling. */
export function plusFriendOf(asked: unknown): PlusFriend {
  const id = castIdSchema.safeParse(asked);
  return id.success && id.data !== "pip" ? id.data : "sterling";
}

/** Which door led to the paywall; undefined when it isn't a new visit (back from Stripe, or still loading). */
export type Door = BrowserEvents["paywall_viewed"]["source"] | undefined;

/** What a learner gets out of each ready Plus friend, in one sentence. A friend can't be made ready without one. */
const promises: Record<Exclude<CharacterId, "pip"> | "bloop", string> = {
  sterling: "Rehearse the interview in English before it counts, and leave knowing what to say better.",
  miso: "Order the lunch and sort out the hotel desk in English, before the trip, when a slip costs nothing.",
  bloop: "Train your ear on the English sounds that blur together, sixteen words at a time.",
};

/** The Plus friends with their own sections on the paywall, in the cast's order. */
export const showcased = ["sterling", "bloop", "miso"] as const satisfies readonly PlusFriend[];
export type Showcased = (typeof showcased)[number];

/** Has its own section on the paywall, so the friends list need not pitch it again. */
export const isShowcased = (id: CastId): boolean => showcased.some((shown) => shown === id);

/** The friend the visitor came for first, then the others; one without sections yet keeps the cast's order. */
export function showcaseOrder(friend: PlusFriend): Showcased[] {
  return [...showcased.filter((id) => id === friend), ...showcased.filter((id) => id !== friend)];
}

/** Who greets them after checkout: the friend they came for, or Sterling when that one isn't ready to be met. */
export const friendToGreet = (asked: unknown): Showcased =>
  showcased.find((id) => id === asked) ?? "sterling";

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
  if (friend === "bloop" || takesCalls(friend))
    return { title: `Let ${name} out.`, promise: promises[friend] };
  return {
    title: `${name} is on the way.`,
    promise: `${name} can’t take calls yet. When they can, they join your Plus at no extra cost.`,
  };
}

/** What Plus is, whichever door they came through: one line on a phone, so the button under the prices stays close. */
export const plusInOneLine = `${readyPlusCast.map(({ name }) => `${name}, `).join("")}longer calls and full reports.`;
