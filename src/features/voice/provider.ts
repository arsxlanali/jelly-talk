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
  | { type: "transcript"; speaker: Speaker; text: string }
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
  close(): void;
}

export interface VoiceProvider {
  /** Resolves once the session is ready for audio; rejects if it cannot be set up. */
  connect(grant: VoiceSessionGrant, onEvent: (event: VoiceEvent) => void): Promise<VoiceConnection>;
}
