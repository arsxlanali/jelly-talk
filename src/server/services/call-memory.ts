import "server-only";
import type { CharacterId } from "@/features/characters/cast";
import { readLastFix, type RememberedFix } from "@/server/db/sessions";

/**
 * What the talk screen shows a returning learner before the call ("Pip remembers: …"). Only Pip remembers a fix;
 * Sterling's notes are about the job and arrive with the interview. Same lookup as the call itself (voice-call.ts),
 * so the line and Pip's instructions always agree.
 */
export async function rememberedFix(
  userId: string,
  character: CharacterId,
  deps = { lastFix: readLastFix },
): Promise<RememberedFix | null> {
  if (character !== "pip") return null;
  return (await deps.lastFix(userId, character)) ?? null;
}
