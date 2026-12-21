/**
 * Bloop's judge, shared by the sound test (your voice) and the word-clip generator (the Ear round's voices): which word
 * of a pair is on a clip? The model is never told which word was meant, and is asked twice with the two words in
 * swapped order. Only an answer both runs agree on counts, so a habit of picking one option can't pass for hearing.
 */
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { patiently } from "./patiently.mjs";
import { appModule } from "./load-app.mjs";

const { FLASH_MODEL } = await appModule("server/services/flash-model.ts");

const TIMEOUT_MS = 20_000;
const answerSchema = z.object({ answer: z.enum(["A", "B", "not_sure"]) });

/** Returns judgeWord(wav, word, partner): "right", "wrong" (both runs heard the partner) or "not_sure". */
export function createJudge(apiKey) {
  const gemini = new GoogleGenAI({ apiKey });

  /** One run: which of two words, in this order, is on the clip. The word, or null for "not sure". */
  async function hears(audio, first, second) {
    const response = await patiently("judge", () =>
      gemini.models.generateContent({
        model: FLASH_MODEL,
        contents: [
          { inlineData: { mimeType: "audio/wav", data: audio } },
          {
            text: `This clip is one English word, said once by one speaker. Which word did you hear?
A: "${first}"
B: "${second}"
Judge only the sound in the clip. Answer "not_sure" if you can't tell them apart.`,
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: z.toJSONSchema(answerSchema),
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          abortSignal: AbortSignal.timeout(TIMEOUT_MS),
        },
      }),
    );
    const { answer } = answerSchema.parse(JSON.parse(response.text ?? "null"));
    return { A: first, B: second, not_sure: null }[answer];
  }

  return async function judgeWord(wav, word, partner) {
    const audio = wav.toString("base64");
    const [a, b] = [word, partner].sort();
    const first = await hears(audio, a, b);
    const second = await hears(audio, b, a);
    if (first === null || first !== second) return "not_sure";
    return first === word ? "right" : "wrong";
  };
}
