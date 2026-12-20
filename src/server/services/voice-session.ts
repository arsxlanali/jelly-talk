import "server-only";
import { type CreateAuthTokenConfig, GoogleGenAI, Modality } from "@google/genai";
import { FREE_CALL_SECONDS } from "@/features/billing/plans";
import type { CharacterId } from "@/features/characters/cast";
import { characterPrompts, characterVoices } from "./character-prompts";
import { voiceEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

/** GA native-audio Live model (Google docs, Dec 2026). ADR 0001. */
export const LIVE_MODEL = "gemini-live-1";
/** Ephemeral tokens work only on v1beta per the current docs (the SDK's JSDoc still says v1alpha; docs win). */
export const LIVE_API_VERSION = "v1beta";
/** Free-tier call length, from the plans (the single source); the token expiry is the server-side backstop. */
export const MAX_CALL_SECONDS = FREE_CALL_SECONDS;
/** Time allowed between minting the token and opening the socket. */
const CONNECT_WINDOW_SECONDS = 60;
/** Grace after the cap so the final turn and transcript can finish arriving. */
const EXPIRY_GRACE_SECONDS = 30;
const PROVIDER_TIMEOUT_MS = 8_000;

export type VoiceSession =
  | { ok: true; token: string; model: string; apiVersion: string; maxSeconds: number; expiresAt: string }
  | { ok: false; reason: "provider_unavailable" };

const secondsFrom = (now: Date, seconds: number) => new Date(now.getTime() + seconds * 1000).toISOString();

/**
 * Token config. Everything set under liveConnectConstraints.config is locked for sessions using the token,
 * so a client cannot swap the model, the character's instructions and voice, or the modality to run its own workload on our bill.
 */
export function buildTokenConfig(character: CharacterId, now: Date): CreateAuthTokenConfig {
  return {
    uses: 1,
    newSessionExpireTime: secondsFrom(now, CONNECT_WINDOW_SECONDS),
    expireTime: secondsFrom(now, MAX_CALL_SECONDS + EXPIRY_GRACE_SECONDS),
    liveConnectConstraints: {
      model: LIVE_MODEL,
      config: {
        responseModalities: [Modality.AUDIO],
        systemInstruction: characterPrompts[character],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: characterVoices[character] } } },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
      },
    },
    httpOptions: { apiVersion: LIVE_API_VERSION, timeout: PROVIDER_TIMEOUT_MS },
  };
}

let client: GoogleGenAI | undefined;
const gemini = () =>
  (client ??= new GoogleGenAI({
    apiKey: voiceEnv().GEMINI_API_KEY,
    httpOptions: { apiVersion: LIVE_API_VERSION },
  }));

export async function mintVoiceToken(
  character: CharacterId,
  context: { requestId: string },
  now = new Date(),
): Promise<VoiceSession> {
  const config = buildTokenConfig(character, now);
  const started = performance.now();
  try {
    const token = await gemini().authTokens.create({ config });
    if (!token.name) throw new Error("Token response had no name");
    logger.info("voice_token_minted", {
      requestId: context.requestId,
      character,
      model: LIVE_MODEL,
      maxSeconds: MAX_CALL_SECONDS,
      ms: Math.round(performance.now() - started),
    });
    return {
      ok: true,
      token: token.name,
      model: LIVE_MODEL,
      apiVersion: LIVE_API_VERSION,
      maxSeconds: MAX_CALL_SECONDS,
      expiresAt: config.expireTime ?? "",
    };
  } catch (error) {
    logger.error("voice_token_failed", { requestId: context.requestId, character, error });
    return { ok: false, reason: "provider_unavailable" };
  }
}
