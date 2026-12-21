import "server-only";
import type { MinutesCap } from "@/features/billing/plans";
import { logger } from "@/lib/logger";
import { readMonthUsage } from "@/server/db/usage";
import type { Plan } from "./entitlements";
import { MIN_CALL_SECONDS, planLimits } from "./voice-call";

/**
 * Which of the visitor's own limits would refuse a call now, or null. The same rules in the same order as
 * reserve_voice_call, which still decides when a call starts: this only lets the page say so sooner. If the database
 * can't say, the answer is null and the call itself finds out.
 */
export async function minutesCap(
  userId: string,
  plan: Plan,
  deps = { read: readMonthUsage },
  now = new Date(),
): Promise<MinutesCap | null> {
  const usage = await deps.read(userId, now);
  if (!usage.ok) {
    logger.error("minutes_read_failed", { cause: usage.cause });
    return null;
  }
  const { secondsPerDay, secondsPerMonth = Infinity } = planLimits[plan];
  if (secondsPerMonth - usage.monthSeconds < MIN_CALL_SECONDS) return "month_cap_reached";
  if (secondsPerDay - usage.todaySeconds < MIN_CALL_SECONDS) return "cap_reached";
  return null;
}
