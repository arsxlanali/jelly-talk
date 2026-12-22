import "server-only";
import { createHash } from "node:crypto";
import {
  FREE_CALL_SECONDS,
  FREE_SECONDS_PER_DAY,
  MISO_CALL_SECONDS,
  PLUS_CALL_SECONDS,
  PLUS_SECONDS_PER_DAY,
  PLUS_SECONDS_PER_MONTH,
} from "@/features/billing/plans";
import { cast, type CharacterId } from "@/features/characters/cast";
import type { InterviewRequest, StoredInterview } from "@/features/characters/interview";
import type { PipTopic } from "@/features/characters/pip-topics";
import type { TravelScene } from "@/features/characters/travel-scenes";
import { createSession, readLastFix, readLastInterview, type LastInterview } from "@/server/db/sessions";
import { addSpend } from "@/server/db/usage";
import type { VoiceSessionGrant } from "@/features/voice/provider";
import { guardEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { releaseVoiceCall, reserveVoiceCall, type Refusal } from "@/server/db/usage";
import type { Plan } from "./entitlements";
import { briefJobAd } from "./job-brief";
import { mintVoiceToken } from "./voice-session";

/**
 * What a minute of live voice may cost at worst. Gemini Live lists ~$0.023/min, but each turn re-bills the whole
 * context, so a long call costs several times that (AGENTS.md, cost and guards). Reserving the worst case keeps the
 * daily ceiling a real ceiling.
 */
export const WORST_USD_PER_MINUTE = 0.1;
/** Free call starts a day from one IP: enough for a household or a classroom pair, not for a script making new users. */
export const IP_CALLS_PER_DAY = 5;
/** A paying user is already capped by their own minutes; the IP limit only has to stop a runaway client. */
export const PLUS_IP_CALLS_PER_DAY = 40;
/** Less time than this left today is not worth a call: refuse instead of a call that ends as it starts. */
export const MIN_CALL_SECONDS = 30;

type Limits = { callSeconds: number; secondsPerDay: number; secondsPerMonth?: number; ipCalls: number };

/** What each plan may use: one short call a day on Free; longer calls from a monthly pool on Plus. */
export const planLimits: Record<Plan, Limits> = {
  free: { callSeconds: FREE_CALL_SECONDS, secondsPerDay: FREE_SECONDS_PER_DAY, ipCalls: IP_CALLS_PER_DAY },
  plus: {
    callSeconds: PLUS_CALL_SECONDS,
    secondsPerDay: PLUS_SECONDS_PER_DAY,
    secondsPerMonth: PLUS_SECONDS_PER_MONTH,
    ipCalls: PLUS_IP_CALLS_PER_DAY,
  },
};

/** Friends whose calls are shorter than the plan allows: a Miso scene is built to fit five minutes. */
const friendCallSeconds: Partial<Record<CharacterId, number>> = { miso: MISO_CALL_SECONDS };

/** How long one call may run: the plan's length, or the friend's if that is shorter. */
export const callSecondsFor = (character: CharacterId, plan: Plan): number =>
  Math.min(planLimits[plan].callSeconds, friendCallSeconds[character] ?? Infinity);

/** The visitor's address, as Vercel sets it: it overwrites any X-Forwarded-For the client sends. */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/** A salted hash that changes every UTC day, so stored rows can't be joined across days or matched to an address. */
export function hashIp(ip: string, salt: string, now: Date): string {
  const day = now.toISOString().slice(0, 10);
  return createHash("sha256").update(`${salt}:${day}:${ip}`).digest("hex");
}

export type CallStart =
  { ok: true; grant: VoiceSessionGrant } | { ok: false; reason: Refusal | "unavailable" | "not_entitled" };

type Caller = {
  character: CharacterId;
  /** Sterling's role, level and job ad, already validated by the route; undefined for every other character. */
  interview?: InterviewRequest;
  /** Pip's topic, from the fixed list (pip-topics.ts). */
  topic?: PipTopic;
  /** Miso's scene, from the fixed list (travel-scenes.ts); stored with the call so the feedback reads it from us. */
  scene?: TravelScene;
  userId: string;
  plan: Plan;
  ip: string;
  requestId: string;
};

export const callDeps = {
  reserve: reserveVoiceCall,
  release: releaseVoiceCall,
  mint: mintVoiceToken,
  record: createSession,
  brief: briefJobAd,
  lastInterview: readLastInterview,
  lastFix: readLastFix,
  addSpend,
};

/**
 * Sterling's interview, ready for his instructions: the job ad (if pasted) boiled down to a brief, and his notes from
 * the learner's last interview. Both are extras, so either failing still lets the interview start; the brief's cost
 * is logged and counted towards today's spend.
 */
async function prepareInterview(
  request: InterviewRequest | undefined,
  context: { userId: string; requestId: string },
  deps: typeof callDeps,
): Promise<{ interview: StoredInterview | undefined; last: LastInterview | undefined }> {
  if (!request) return { interview: undefined, last: undefined };
  const { jobAd, ...setup } = request;
  const [brief, last] = await Promise.all([
    jobAd ? deps.brief(jobAd, setup.role) : undefined,
    deps.lastInterview(context.userId),
  ]);
  if (brief && brief.costUsd > 0) await deps.addSpend(brief.costUsd);
  if (brief?.ok) {
    logger.info("job_brief_written", { requestId: context.requestId, ms: brief.ms, costUsd: brief.costUsd });
  } else if (brief) {
    logger.error("job_brief_failed", { requestId: context.requestId, ms: brief.ms, cause: brief.cause });
  }
  return { interview: brief?.ok ? { ...setup, brief: brief.data } : setup, last };
}

/**
 * Starts a voice call only if the visitor has time left today, their IP has starts left, and today's AI spend stays
 * under the ceiling; all three are checked and reserved in one database transaction. Seconds are charged when the
 * token is minted and never refunded on hang-up (tokens can't be revoked); they are given back only if the browser
 * never gets a token. The call is recorded as a session, whose id the browser uses to ask for feedback afterwards.
 */
export async function startVoiceCall(
  { character, interview, topic, scene, userId, plan, ip, requestId }: Caller,
  deps = callDeps,
  now = new Date(),
): Promise<CallStart> {
  if (cast[character].tier === "plus" && plan !== "plus") {
    logger.info("voice_call_refused", { requestId, character, reason: "not_entitled" });
    return { ok: false, reason: "not_entitled" };
  }
  const limits = planLimits[plan];
  const env = guardEnv();
  const ipHash = hashIp(ip, env.IP_HASH_SALT, now);
  const reservation = await deps.reserve(userId, ipHash, {
    wantSeconds: callSecondsFor(character, plan),
    minSeconds: MIN_CALL_SECONDS,
    userCapSeconds: limits.secondsPerDay,
    monthCapSeconds: limits.secondsPerMonth,
    ipCapCalls: limits.ipCalls,
    usdPerSecond: WORST_USD_PER_MINUTE / 60,
    ceilingUsd: env.SPEND_CEILING_USD_DAILY,
  });
  if (!reservation.ok) {
    if (reservation.reason === "database_unavailable") {
      logger.error("voice_call_guard_failed", { requestId, cause: reservation.cause });
      return { ok: false, reason: "unavailable" };
    }
    logger.info("voice_call_refused", { requestId, character, reason: reservation.reason });
    return { ok: false, reason: reservation.reason };
  }

  const { seconds, usd } = reservation;
  logger.info("voice_call_reserved", { requestId, character, seconds, reservedUsd: usd });
  // Pip's one remembered fix (Pip's own calls only, Free and Plus alike); Sterling's notes come with his interview.
  const [prepared, lastFix] = await Promise.all([
    prepareInterview(interview, { userId, requestId }, deps),
    character === "pip" ? deps.lastFix(userId, "pip") : undefined,
  ]);
  const minted = await deps.mint(
    character,
    { requestId, seconds, interview: prepared.interview, last: prepared.last, lastFix, topic, scene },
    now,
  );
  if (minted.ok) {
    const { ok: _ok, ...token } = minted;
    const recorded = await deps.record({
      userId,
      characterId: character,
      interview: prepared.interview,
      scene,
      seconds,
      expiresAt: token.expiresAt,
    });
    if (recorded.ok) return { ok: true, grant: { ...token, sessionId: recorded.id } };
    // The token is never handed out, so nobody can use the reservation: give it back.
    logger.error("voice_session_record_failed", { requestId, cause: recorded.cause });
  }

  const released = await deps.release(userId, ipHash, seconds, usd);
  logger.info("voice_call_released", { requestId, seconds, released });
  return { ok: false, reason: "unavailable" };
}
