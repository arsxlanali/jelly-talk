import "server-only";
import { z } from "zod";
import { serviceClient } from "./client";

/** The limits one reservation is checked against; the caller picks them (src/server/services/voice-guard.ts). */
export type ReservationLimits = {
  wantSeconds: number;
  minSeconds: number;
  userCapSeconds: number;
  ipCapCalls: number;
  usdPerSecond: number;
  ceilingUsd: number;
};

const refusalSchema = z.enum(["cap_reached", "ip_limited", "spend_ceiling"]);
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

/** Reserves a call's seconds and cost in one transaction (reserve_voice_call in the usage_guards migration). */
export async function reserveVoiceCall(
  userId: string,
  ipHash: string,
  limits: ReservationLimits,
): Promise<Reservation> {
  // No generated types until the project is linked: the row is parsed below instead of trusted.
  const result = await serviceClient().rpc("reserve_voice_call", {
    p_user: userId,
    p_ip_hash: ipHash,
    p_want_seconds: limits.wantSeconds,
    p_min_seconds: limits.minSeconds,
    p_user_cap_seconds: limits.userCapSeconds,
    p_ip_cap_calls: limits.ipCapCalls,
    p_usd_per_second: limits.usdPerSecond,
    p_ceiling_usd: limits.ceilingUsd,
  });
  if (result.error) return { ok: false, reason: "database_unavailable", cause: result.error.message };
  const data: unknown = result.data;
  const [row] = z.array(rowSchema).safeParse(data).data ?? [];
  if (!row) return { ok: false, reason: "database_unavailable", cause: "unexpected reservation row" };
  return row.reason
    ? { ok: false, reason: row.reason }
    : { ok: true, seconds: row.granted_seconds, usd: row.usd };
}

/** Gives a reservation back. Only for a call that never got a token. Returns whether it was given back. */
export async function releaseVoiceCall(userId: string, ipHash: string, seconds: number, usd: number) {
  const { error } = await serviceClient().rpc("release_voice_call", {
    p_user: userId,
    p_ip_hash: ipHash,
    p_seconds: seconds,
    p_usd: usd,
  });
  return !error;
}
