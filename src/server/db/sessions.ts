import "server-only";
import { z } from "zod";
import type { CharacterId } from "@/features/characters/cast";
import { storedInterviewSchema, type StoredInterview } from "@/features/characters/interview";
import { travelSceneSchema, type TravelScene } from "@/features/characters/travel-scenes";
import { callFeedbackSchema, fixSchema, type CallFeedback } from "@/features/feedback/schema";
import type { TranscriptLine } from "@/features/voice/call-log";
import { serviceClient } from "./client";
import type { Json } from "./types";

const transcriptSchema = z.array(z.object({ speaker: z.enum(["user", "character"]), text: z.string() }));

type DbFailure = { ok: false; reason: "database_unavailable"; cause: string };
const failure = (cause: string): DbFailure => ({ ok: false, reason: "database_unavailable", cause });

/** A transcript as stored JSON: plain objects, so it fits the column's Json type without a cast. */
const asJson = (lines: readonly TranscriptLine[]): Json =>
  lines.map(({ speaker, text }) => ({ speaker, text }));

/** Records a call the server just started, so its feedback can be asked for later. */
export async function createSession(call: {
  userId: string;
  characterId: string;
  interview: StoredInterview | undefined;
  /** Miso's scene; undefined for every other character. */
  scene: TravelScene | undefined;
  seconds: number;
  expiresAt: string;
}): Promise<{ ok: true; id: string } | DbFailure> {
  const { data, error } = await serviceClient()
    .from("sessions")
    .insert({
      user_id: call.userId,
      character_id: call.characterId,
      interview: call.interview ?? null,
      scene: call.scene ?? null,
      seconds: call.seconds,
      expires_at: call.expiresAt,
    })
    .select("id")
    .single();
  return error ? failure(error.message) : { ok: true, id: data.id };
}

export type Claim =
  | {
      ok: true;
      transcript: TranscriptLine[];
      characterId: string;
      interview: StoredInterview | undefined;
      scene: TravelScene | undefined;
    }
  /** Not the owner, already written, out of attempts, or too late: nothing to do. */
  | { ok: false; reason: "not_claimable" }
  | DbFailure;

/** Claims one feedback run for the owner's call (claim_call_feedback in the call_sessions migration). */
export async function claimCallFeedback(
  sessionId: string,
  userId: string,
  transcript: readonly TranscriptLine[],
): Promise<Claim> {
  const result = await serviceClient().rpc("claim_call_feedback", {
    p_session: sessionId,
    p_user: userId,
    p_transcript: asJson(transcript),
  });
  if (result.error) return failure(result.error.message);
  const [row] = result.data;
  if (!row) return { ok: false, reason: "not_claimable" };
  const stored = transcriptSchema.safeParse(row.transcript);
  if (!stored.success) return failure("stored transcript has an unexpected shape");
  // Written by us at mint time; parsed again anyway, and a call without a usable one is reviewed as a plain chat.
  const interview = storedInterviewSchema.safeParse(row.interview);
  // The column only allows real scenes; a call without one (any friend but Miso) is reviewed as a plain chat.
  const scene = travelSceneSchema.safeParse(row.scene);
  return {
    ok: true,
    transcript: stored.data,
    characterId: row.character_id,
    interview: interview.success ? interview.data : undefined,
    scene: scene.success ? scene.data : undefined,
  };
}

export type FeedbackOutcome =
  | { status: "ready"; feedback: CallFeedback; costUsd: number }
  | { status: "too_short" }
  | { status: "failed"; costUsd: number };

/** Stores how a feedback run ended. Returns whether it was stored. */
export async function saveFeedback(sessionId: string, outcome: FeedbackOutcome): Promise<boolean> {
  const { error } = await serviceClient()
    .from("sessions")
    .update({
      feedback_status: outcome.status,
      feedback: outcome.status === "ready" ? outcome.feedback : null,
      feedback_cost_usd: "costUsd" in outcome ? outcome.costUsd : 0,
    })
    .eq("id", sessionId);
  return !error;
}

const rowSchema = z.object({
  character_id: z.string(),
  feedback_status: z.enum(["waiting", "writing", "ready", "too_short", "failed"]),
  feedback_attempts: z.number().int(),
  feedback: callFeedbackSchema.nullable(),
  /** Miso's scene; null for every other character. */
  scene: travelSceneSchema.nullable(),
});
export type SessionRow = z.infer<typeof rowSchema>;

/** The owner's view of a call, or undefined if it doesn't exist or isn't theirs. */
export async function readSession(
  sessionId: string,
  userId: string,
): Promise<{ ok: true; row: SessionRow | undefined } | DbFailure> {
  const { data, error } = await serviceClient()
    .from("sessions")
    .select("character_id, feedback_status, feedback_attempts, feedback, scene")
    .eq("id", sessionId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) return failure(error.message);
  if (!data) return { ok: true, row: undefined };
  const row = rowSchema.safeParse(data);
  return row.success ? { ok: true, row: row.data } : failure("session row has an unexpected shape");
}

/** One phrase a character brings back into the next call: what the learner said, and how they could say it. */
export type RememberedFix = { said: string; better: string };

const rememberedFixSchema = z.object({ fix: fixSchema.pick({ said: true, better: true }) });

/**
 * The top fix from the learner's newest call with this character that got its feedback, or undefined if there is none
 * (or it can't be read: memory is a nicety, so a failure here never stops a call). Reads only that one fix, not the
 * report, and is served by sessions_user_character_started_idx.
 */
export async function readLastFix(
  userId: string,
  characterId: CharacterId,
): Promise<RememberedFix | undefined> {
  const { data, error } = await serviceClient()
    .from("sessions")
    .select("fix:feedback->fixes->0")
    .eq("user_id", userId)
    .eq("character_id", characterId)
    .eq("feedback_status", "ready")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return undefined;
  const row = rememberedFixSchema.safeParse(data);
  return row.success ? row.data.fix : undefined;
}

/** What Sterling remembers of a learner's last interview with him: the job, what they fixed, and the tip. */
export type LastInterview = {
  role: string;
  fixes: { said: string; better: string }[];
  nextTime: string;
};

const lastInterviewSchema = z.object({
  interview: storedInterviewSchema,
  feedback: callFeedbackSchema,
});

/**
 * The learner's most recent Sterling interview that got its feedback, or undefined if there is none yet (or it can't
 * be read: memory is a nicety, so a failure here never stops a call).
 */
export async function readLastInterview(userId: string): Promise<LastInterview | undefined> {
  const { data, error } = await serviceClient()
    .from("sessions")
    .select("interview, feedback")
    .eq("user_id", userId)
    .eq("character_id", "sterling")
    .eq("feedback_status", "ready")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return undefined;
  const row = lastInterviewSchema.safeParse(data);
  if (!row.success) return undefined;
  const { interview, feedback } = row.data;
  return {
    role: interview.role,
    fixes: feedback.fixes.map(({ said, better }) => ({ said, better })),
    nextTime: feedback.report.nextTime,
  };
}
