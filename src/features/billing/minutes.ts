import { z } from "zod";
import { PLUS_SECONDS_PER_DAY, PLUS_SECONDS_PER_MONTH } from "./plans";

/** What a visitor has left to talk, as the talk screen shows it. The server's reservation still decides each call. */
export const minutesLeftSchema = z.object({
  /** The limit that would refuse a call now, or null while one could start. */
  cap: z.enum(["cap_reached", "month_cap_reached"]).nullable(),
  seconds: z.number().int().nonnegative(),
  /** Whose seconds those are: today's, or the month's when they run out first. */
  of: z.enum(["day", "month"]),
});
export type MinutesLeft = z.infer<typeof minutesLeftSchema>;

/**
 * "10 of today’s 15 minutes left. A call uses 10." for a Plus member. A call is charged in full when it starts, so
 * this says what it uses, never "up to". With less left than that, the call is cut short: say so before it starts.
 */
export function plusMinutesLine(
  { seconds, of }: MinutesLeft,
  callSeconds: number,
  what: "call" | "scene" = "call",
): string {
  const left = Math.max(1, Math.floor(seconds / 60));
  if (seconds < callSeconds)
    return `Only ${left} ${left === 1 ? "minute" : "minutes"} left ${of === "month" ? "this month" : "today"}, so this ${what} will be short.`;
  const total =
    of === "month"
      ? `this month’s ${PLUS_SECONDS_PER_MONTH / 60} minutes`
      : `today’s ${PLUS_SECONDS_PER_DAY / 60} minutes`;
  return `${left} of ${total} left. A ${what} uses ${callSeconds / 60}.`;
}
