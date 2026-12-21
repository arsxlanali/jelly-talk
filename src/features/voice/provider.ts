import { z } from "zod";

/**
 * Provider-agnostic voice call contract (ADR 0001). The UI and call logic depend only on this file, so Gemini Live
 * can be swapped for another realtime provider or an STT → LLM → TTS pipeline without touching them.
 */

/** What POST /api/voice/session returns: everything the browser needs to open one call. */
export const voiceSessionGrantSchema = z.object({
  token: z.string().min(1),
  model: z.string().min(1),
  apiVersion: z.string().min(1),
  maxSeconds: z.number().int().positive(),
  expiresAt: z.string(),
  /** The call's id on our server: the browser sends the transcript there when the call ends. */
  sessionId: z.uuid(),
});
export type VoiceSessionGrant = z.infer<typeof voiceSessionGrantSchema>;

export type Speaker = "user" | "character";

export type CloseReason =
  /** We closed it (the user ended the call, or the time cap). */
  | "ended"
  /** The provider ended it by policy: token expired, or no audio for too long. */
  | "expired"
  /** Anything else: network drop, provider error. */
  | "lost";

export type VoiceEvent =
  | { type: "audio"; pcm: Uint8Array }
  /** `interim`: a fast, provisional transcript of the user while they are still speaking. */
  | { type: "transcript"; speaker: Speaker; text: string; interim?: boolean }
  /** The user talked over the character: drop any audio still queued. */
  | { type: "interrupted" }
  | { type: "turn_complete" }
  | { type: "usage"; totalTokens: number; promptTokens: number; responseTokens: number }
  /** The provider will close soon (seconds left). */
  | { type: "closing_soon"; secondsLeft: number }
  | { type: "closed"; reason: CloseReason; detail: string };

export interface VoiceConnection {
  /** 16 kHz 16-bit little-endian mono PCM. */
  sendAudio(pcm: Uint8Array): void;
  /** A short instruction from the app (not the user), e.g. "time is nearly up, wrap up". */
  sendNote(text: string): void;
  close(): void;
}

export interface VoiceProvider {
  /** Resolves once the session is ready for audio; rejects if it cannot be set up. */
  connect(grant: VoiceSessionGrant, onEvent: (event: VoiceEvent) => void): Promise<VoiceConnection>;
}

/** With this many seconds left, the character is asked to wrap up, so it ends the call itself, in character. */
export const WRAP_UP_AT_SECONDS = 25;
/** Sent once through `sendNote` at that point. Shared with scripts/trial-miso.mjs, so a trial ends like a call. */
export const WRAP_UP_NOTE =
  "Time check from the app: about 20 seconds left. Finish your current thought, then end the call your way.";
