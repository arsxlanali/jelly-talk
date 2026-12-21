import "server-only";
import type { MinutesLeft } from "@/features/billing/minutes";
import { logger } from "@/lib/logger";
import { readMonthUsage } from "@/server/db/usage";
import type { Plan } from "./entitlements";
import { MIN_CALL_SECONDS, planLimits } from "./voice-call";

/**
 * What the visitor has left to talk, and which limit would refuse a call now. The same rules in the same order as
 * reserve_voice_call, which still decides when a call starts: this only lets the page say so sooner. If the database
 * can't say, the answer is null and the call itself finds out.
 */
export async function minutesLeft(
  userId: string,
  plan: Plan,
  deps = { read: readMonthUsage },
  now = new Date(),
): Promise<MinutesLeft | null> {
  const usage = await deps.read(userId, now);
  if (!usage.ok) {
    logger.error("minutes_read_failed", { cause: usage.cause });
    return null;
  }
  const { secondsPerDay, secondsPerMonth = Infinity } = planLimits[plan];
  const day = Math.max(0, secondsPerDay - usage.todaySeconds);
  const month = Math.max(0, secondsPerMonth - usage.monthSeconds);
  const left = month < day ? { seconds: month, of: "month" as const } : { seconds: day, of: "day" as const };
  if (month < MIN_CALL_SECONDS) return { ...left, cap: "month_cap_reached" };
  return { ...left, cap: day < MIN_CALL_SECONDS ? "cap_reached" : null };
}
