import "server-only";
import { cast, castIdSchema } from "@/features/characters/cast";
import { countFillers, learnerWordCount } from "@/features/feedback/fillers";
import type { CallResult } from "@/features/feedback/schema";
import type { TranscriptLine } from "@/features/voice/call-log";
import { logger } from "@/lib/logger";
import { claimCallFeedback, readSession, saveFeedback, type SessionRow } from "@/server/db/sessions";
import { addSpend } from "@/server/db/usage";
import { FEEDBACK_MODEL, writeFeedback } from "./feedback-model";

/** Below this many words from the learner there is nothing real to fix: say so instead of paying a model to invent. */
export const MIN_LEARNER_WORDS = 15;
const MAX_ATTEMPTS = 3;

export type ResultLookup =
  { ok: true; result: CallResult } | { ok: false; reason: "not_found" | "unavailable" };

/** The result screen's view of a stored call. The full report is only included for those who may see it (Plus). */
export function toResult(row: SessionRow, fullReport: boolean): CallResult {
  const characterId = row.character_id;
  switch (row.feedback_status) {
    case "ready":
      return row.feedback
        ? {
            status: "ready",
            characterId,
            feedback: { ...row.feedback, report: fullReport ? row.feedback.report : null },
          }
        : { status: "failed", characterId, canRetry: false };
    case "too_short":
      return { status: "too_short", characterId };
    case "failed":
      return { status: "failed", characterId, canRetry: row.feedback_attempts < MAX_ATTEMPTS };
    default:
      return { status: "writing", characterId };
  }
}

export const feedbackDeps = {
  claim: claimCallFeedback,
  read: readSession,
  save: saveFeedback,
  write: writeFeedback,
  addSpend,
};

type Finish = {
  sessionId: string;
  userId: string;
  transcript: readonly TranscriptLine[];
  requestId: string;
  /** Plus: the full report comes back too. */
  fullReport: boolean;
};

/**
 * The owner's call result, or why there is none. `fullReport` is false for free visitors, so the report stays on the
 * server; Plus passes true.
 */
export async function getCallResult(
  sessionId: string,
  userId: string,
  fullReport: boolean,
  deps = feedbackDeps,
): Promise<ResultLookup> {
  const read = await deps.read(sessionId, userId);
  if (!read.ok) return { ok: false, reason: "unavailable" };
  return read.row ? { ok: true, result: toResult(read.row, fullReport) } : { ok: false, reason: "not_found" };
}

/**
 * Writes the feedback for a call that just ended. The claim makes it run once per attempt, for the owner only; a call
 * already written (or out of attempts) just returns what is stored. The model's cost is logged and added to today's
 * spend, which the voice guard's ceiling reads.
 */
export async function finishCall(
  { sessionId, userId, transcript, requestId, fullReport }: Finish,
  deps = feedbackDeps,
) {
  const claim = await deps.claim(sessionId, userId, transcript);
  if (!claim.ok) {
    if (claim.reason === "database_unavailable") {
      logger.error("feedback_claim_failed", { requestId, cause: claim.cause });
      return { ok: false, reason: "unavailable" } satisfies ResultLookup;
    }
    return getCallResult(sessionId, userId, fullReport, deps);
  }

  if (learnerWordCount(claim.transcript) < MIN_LEARNER_WORDS) {
    await deps.save(sessionId, { status: "too_short" });
    logger.info("feedback_skipped", { requestId, reason: "too_short" });
    return getCallResult(sessionId, userId, fullReport, deps);
  }

  const character = castIdSchema.safeParse(claim.characterId);
  const name = character.success ? cast[character.data].name : "Pip";
  const run = await deps.write(claim.transcript, name, claim.interview);
  const outcome = run.ok
    ? {
        status: "ready" as const,
        feedback: { ...run.feedback, fillers: countFillers(claim.transcript) },
        costUsd: run.costUsd,
      }
    : { status: "failed" as const, costUsd: run.costUsd };
  // Independent writes: counting the spend need not wait for the result to be saved.
  await Promise.all([
    deps.save(sessionId, outcome),
    run.costUsd > 0 ? deps.addSpend(run.costUsd) : undefined,
  ]);

  if (run.ok) {
    logger.info("feedback_written", {
      requestId,
      model: FEEDBACK_MODEL,
      ms: run.ms,
      tokens: run.tokens,
      costUsd: run.costUsd,
    });
  } else {
    logger.error("feedback_failed", { requestId, model: FEEDBACK_MODEL, ms: run.ms, cause: run.cause });
  }
  return getCallResult(sessionId, userId, fullReport, deps);
}
