import "server-only";
import { type CreateAuthTokenConfig, GoogleGenAI, Modality } from "@google/genai";
import type { CharacterId } from "@/features/characters/cast";
import type { StoredInterview } from "@/features/characters/interview";
import type { LastInterview } from "@/server/db/sessions";
import { callInstructions, characterVoices } from "./character-prompts";
import { LIVE_API_VERSION, LIVE_MODEL } from "./live-model";
import { voiceEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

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
export function buildTokenConfig(
  character: CharacterId,
  call: { seconds: number; interview: StoredInterview | undefined; last?: LastInterview },
  now: Date,
): CreateAuthTokenConfig {
  const { seconds, interview, last } = call;
  return {
    uses: 1,
    newSessionExpireTime: secondsFrom(now, CONNECT_WINDOW_SECONDS),
    expireTime: secondsFrom(now, seconds + EXPIRY_GRACE_SECONDS),
    liveConnectConstraints: {
      model: LIVE_MODEL,
      config: {
        responseModalities: [Modality.AUDIO],
        systemInstruction: callInstructions(character, interview, last),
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

/** Mints a token for one call of `seconds` (already reserved by the voice guard), expiring shortly after it. */
export async function mintVoiceToken(
  character: CharacterId,
  context: {
    requestId: string;
    seconds: number;
    interview: StoredInterview | undefined;
    last?: LastInterview;
  },
  now = new Date(),
): Promise<VoiceSession> {
  const { seconds, interview, last } = context;
  const config = buildTokenConfig(character, { seconds, interview, last }, now);
  const started = performance.now();
  try {
    const token = await gemini().authTokens.create({ config });
    if (!token.name) throw new Error("Token response had no name");
    logger.info("voice_token_minted", {
      requestId: context.requestId,
      character,
      model: LIVE_MODEL,
      maxSeconds: seconds,
      ms: Math.round(performance.now() - started),
    });
    return {
      ok: true,
      token: token.name,
      model: LIVE_MODEL,
      apiVersion: LIVE_API_VERSION,
      maxSeconds: seconds,
      expiresAt: config.expireTime ?? "",
    };
  } catch (error) {
    logger.error("voice_token_failed", { requestId: context.requestId, character, error });
    return { ok: false, reason: "provider_unavailable" };
  }
}
