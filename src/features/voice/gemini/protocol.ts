import { z } from "zod";
import { base64ToBytes } from "../audio/pcm";
import type { VoiceEvent } from "../provider";

/**
 * The subset of the Gemini Live (BidiGenerateContent) wire protocol we use, validated with zod. Shapes match the
 * official @google/genai client (dist/web/index.mjs) and the WebSocket guide. Unknown fields are ignored, so new
 * server fields do not break the call.
 */

const textSchema = z.object({ text: z.string().optional() });

const serverMessageSchema = z.object({
  setupComplete: z.object({}).optional(),
  serverContent: z
    .object({
      modelTurn: z
        .object({
          parts: z
            .array(z.object({ inlineData: z.object({ mimeType: z.string(), data: z.string() }).optional() }))
            .optional(),
        })
        .optional(),
      inputTranscription: textSchema.optional(),
      interimInputTranscription: textSchema.optional(),
      outputTranscription: textSchema.optional(),
      interrupted: z.boolean().optional(),
      turnComplete: z.boolean().optional(),
    })
    .optional(),
  usageMetadata: z
    .object({
      promptTokenCount: z.number().optional(),
      responseTokenCount: z.number().optional(),
      totalTokenCount: z.number().optional(),
    })
    .optional(),
  goAway: z.object({ timeLeft: z.string().optional() }).optional(),
});
export type ServerMessage = z.infer<typeof serverMessageSchema>;

/** Returns undefined for frames that are not JSON or do not match (logged by the caller, never thrown). */
export function parseServerMessage(raw: string): ServerMessage | undefined {
  try {
    const result = serverMessageSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

/** Durations arrive as protobuf JSON strings such as "12.5s". */
const parseSeconds = (duration: string | undefined) => Number.parseFloat(duration ?? "0") || 0;

type ServerContent = NonNullable<ServerMessage["serverContent"]>;

function transcriptEvents(content: ServerContent): VoiceEvent[] {
  const sources = [
    { text: content.inputTranscription?.text, speaker: "user", interim: false },
    { text: content.interimInputTranscription?.text, speaker: "user", interim: true },
    { text: content.outputTranscription?.text, speaker: "character", interim: false },
  ] as const;
  return sources.flatMap(({ text, speaker, interim }): VoiceEvent[] =>
    text ? [{ type: "transcript", speaker, text, ...(interim ? { interim } : {}) }] : [],
  );
}

function contentEvents(content: ServerContent): VoiceEvent[] {
  const events: VoiceEvent[] = [];
  if (content.interrupted) events.push({ type: "interrupted" });
  for (const part of content.modelTurn?.parts ?? []) {
    if (part.inlineData?.mimeType.startsWith("audio/pcm")) {
      events.push({ type: "audio", pcm: base64ToBytes(part.inlineData.data) });
    }
  }
  events.push(...transcriptEvents(content));
  if (content.turnComplete) events.push({ type: "turn_complete" });
  return events;
}

/** One server message can carry several things at once (audio + transcript + turn end); order matters. */
export function toVoiceEvents(message: ServerMessage): VoiceEvent[] {
  const events = message.serverContent ? contentEvents(message.serverContent) : [];
  const usage = message.usageMetadata;
  if (usage?.totalTokenCount !== undefined) {
    events.push({
      type: "usage",
      totalTokens: usage.totalTokenCount,
      promptTokens: usage.promptTokenCount ?? 0,
      responseTokens: usage.responseTokenCount ?? 0,
    });
  }
  if (message.goAway)
    events.push({ type: "closing_soon", secondsLeft: parseSeconds(message.goAway.timeLeft) });
  return events;
}

export const setupMessage = (model: string) => JSON.stringify({ setup: { model: `models/${model}` } });

export const audioMessage = (base64Pcm: string, mimeType: string) =>
  JSON.stringify({ realtimeInput: { audio: { data: base64Pcm, mimeType } } });

/** A text turn from the app. The model answers it, so it is used to open the call and to ask for the wrap-up. */
export const noteMessage = (text: string) =>
  JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text }] }], turnComplete: true } });

/** Audio-only input would otherwise wait for the user to speak first. Shared with scripts/trial-miso.mjs. */
export const OPENING_NOTE = "The learner has just joined the call. Say hello and start.";
export const openingMessage = () => noteMessage(OPENING_NOTE);
