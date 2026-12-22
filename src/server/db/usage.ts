import "server-only";
import { z } from "zod";
import { serviceClient } from "./client";

/** The limits one reservation is checked against; the caller picks them (src/server/services/voice-guard.ts). */
export type ReservationLimits = {
  wantSeconds: number;
  minSeconds: number;
  userCapSeconds: number;
  /** Seconds a month, counted from the 1st (UTC); undefined means no monthly limit. */
  monthCapSeconds?: number;
  ipCapCalls: number;
  usdPerSecond: number;
  ceilingUsd: number;
  /** Free calls only: their share of the day's ceiling, so free traffic can't use up what Plus needs. */
  freeCeilingUsd?: number;
};

const refusalSchema = z.enum(["month_cap_reached", "cap_reached", "ip_limited", "spend_ceiling"]);
export type Refusal = z.infer<typeof refusalSchema>;

const rowSchema = z.object({
  granted_seconds: z.number().int(),
  // numeric comes back as a number or a string depending on its size.
  usd: z.coerce.number(),
  reason: refusalSchema.nullable(),
});

export type Reservation =
  | { ok: true; seconds: number; usd: number }
  | { ok: false; reason: Refusal }
  | { ok: false; reason: "database_unavailable"; cause: string };

/** Reserves a call's seconds and cost in one transaction (reserve_voice_call, last replaced in the free_spend_share migration). */
export async function reserveVoiceCall(
  userId: string,
  ipHash: string,
  limits: ReservationLimits,
): Promise<Reservation> {
  const result = await serviceClient().rpc("reserve_voice_call", {
    p_user: userId,
    p_ip_hash: ipHash,
    p_want_seconds: limits.wantSeconds,
    p_min_seconds: limits.minSeconds,
    p_user_cap_seconds: limits.userCapSeconds,
    p_ip_cap_calls: limits.ipCapCalls,
    p_usd_per_second: limits.usdPerSecond,
    p_ceiling_usd: limits.ceilingUsd,
    p_month_cap_seconds: limits.monthCapSeconds,
    p_free_ceiling_usd: limits.freeCeilingUsd,
  });
  if (result.error) return { ok: false, reason: "database_unavailable", cause: result.error.message };
  // The generated types say `reason: string`; the schema narrows it to the refusals the function can return.
  const [row] = z.array(rowSchema).safeParse(result.data).data ?? [];
  if (!row) return { ok: false, reason: "database_unavailable", cause: "unexpected reservation row" };
  return row.reason
    ? { ok: false, reason: row.reason }
    : { ok: true, seconds: row.granted_seconds, usd: row.usd };
}

export type MonthUsage =
  | { ok: true; todaySeconds: number; monthSeconds: number }
  | { ok: false; reason: "database_unavailable"; cause: string };

/** The seconds a visitor has reserved today and since the 1st. Days and months are UTC, as in reserve_voice_call. */
export async function readMonthUsage(userId: string, now: Date): Promise<MonthUsage> {
  const today = now.toISOString().slice(0, 10);
  const { data, error } = await serviceClient()
    .from("usage_daily")
    .select("day, seconds")
    .eq("user_id", userId)
    .gte("day", `${today.slice(0, 7)}-01`);
  if (error) return { ok: false, reason: "database_unavailable", cause: error.message };
  return {
    ok: true,
    todaySeconds: data.find(({ day }) => day === today)?.seconds ?? 0,
    monthSeconds: data.reduce((sum, { seconds }) => sum + seconds, 0),
  };
}

/**
 * Gives a reservation back. Only for a call that never got a token. `free` gives back the free share too, as the
 * reservation took it. Returns whether it was given back.
 */
export async function releaseVoiceCall(
  userId: string,
  ipHash: string,
  seconds: number,
  usd: number,
  free: boolean,
) {
  const { error } = await serviceClient().rpc("release_voice_call", {
    p_user: userId,
    p_ip_hash: ipHash,
    p_seconds: seconds,
    p_usd: usd,
    p_free: free,
  });
  return !error;
}

/** How many calls this IP (as hashed for today) has started today; 0 when none. */
export async function readIpCalls(
  ipHash: string,
  now: Date,
): Promise<{ ok: true; calls: number } | { ok: false; reason: "database_unavailable"; cause: string }> {
  const { data, error } = await serviceClient()
    .from("ip_daily")
    .select("calls")
    .eq("ip_hash", ipHash)
    .eq("day", now.toISOString().slice(0, 10))
    .maybeSingle();
  if (error) return { ok: false, reason: "database_unavailable", cause: error.message };
  return { ok: true, calls: data?.calls ?? 0 };
}

/** What today's (UTC) calls and model runs have cost so far; 0 before the first one. */
export async function readSpendToday(
  now: Date,
): Promise<{ ok: true; usd: number } | { ok: false; reason: "database_unavailable"; cause: string }> {
  const { data, error } = await serviceClient()
    .from("spend_daily")
    .select("usd")
    .eq("day", now.toISOString().slice(0, 10))
    .maybeSingle();
  if (error) return { ok: false, reason: "database_unavailable", cause: error.message };
  return { ok: true, usd: Number(data?.usd ?? 0) };
}

/** Adds what a model call cost to today's spend (add_spend in the call_sessions migration). */
export async function addSpend(usd: number) {
  const { error } = await serviceClient().rpc("add_spend", { p_usd: usd });
  return !error;
}
