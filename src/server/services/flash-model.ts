import "server-only";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { voiceEnv } from "@/lib/env";

/** The text model named in the scope (feedback, job briefs); the SDK (3.12) documents this id. */
export const FLASH_MODEL = "gemini-3.8-flash";
/**
 * Standard prices per token from ai.google.dev/gemini-api/docs/pricing (checked 2026-12-20). The introductory rate is
 * half this until 2026-12-31; logging at the standard rate keeps the spend ceiling honest after it ends. Output
 * includes thinking tokens.
 */
const USD_PER_INPUT_TOKEN = 1.5 / 1_000_000;
const USD_PER_OUTPUT_TOKEN = 7.5 / 1_000_000;

export type FlashRun<T> =
  | { ok: true; data: T; costUsd: number; tokens: { input: number; output: number }; ms: number }
  | { ok: false; cause: string; costUsd: number; ms: number };

let client: GoogleGenAI | undefined;
const gemini = () => (client ??= new GoogleGenAI({ apiKey: voiceEnv().GEMINI_API_KEY }));

/**
 * One structured-output call: the shape is fixed by the schema, the answer is parsed with it (model output is
 * untrusted), nothing else runs, and the cost is measured whether or not the answer fits.
 */
export async function generateJson<T>(
  schema: z.ZodType<T>,
  request: { instructions: string; contents: string; timeoutMs: number },
): Promise<FlashRun<T>> {
  const started = performance.now();
  const ms = () => Math.round(performance.now() - started);
  let response;
  try {
    response = await gemini().models.generateContent({
      model: FLASH_MODEL,
      contents: request.contents,
      config: {
        systemInstruction: request.instructions,
        responseMimeType: "application/json",
        responseJsonSchema: z.toJSONSchema(schema),
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        abortSignal: AbortSignal.timeout(request.timeoutMs),
      },
    });
  } catch (error) {
    // A timeout aborts our wait, not Google's work: the prompt may still be billed, and the ceiling must see it.
    return {
      ok: false,
      cause: error instanceof Error ? error.message : "unknown error",
      costUsd: estimatedInputUsd(request),
      ms: ms(),
    };
  }
  const usage = response.usageMetadata;
  const tokens = {
    input: usage?.promptTokenCount ?? 0,
    output: (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0),
  };
  const costUsd = tokens.input * USD_PER_INPUT_TOKEN + tokens.output * USD_PER_OUTPUT_TOKEN;
  const parsed = schema.safeParse(parseJson(response.text));
  return parsed.success
    ? { ok: true, data: parsed.data, costUsd, tokens, ms: ms() }
    : { ok: false, cause: "answer did not match the schema", costUsd, ms: ms() };
}

/** About four characters a token: an upper bound for a prompt whose usage never came back. */
export function estimatedInputUsd(request: { instructions: string; contents: string }): number {
  return Math.ceil((request.instructions.length + request.contents.length) / 4) * USD_PER_INPUT_TOKEN;
}

/** The model's text as JSON, or undefined when it isn't JSON (the schema then refuses it). */
function parseJson(text: string | undefined): unknown {
  try {
    return JSON.parse(text ?? "null");
  } catch {
    return undefined;
  }
}
