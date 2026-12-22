import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const generateContent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/env", () => ({ voiceEnv: () => ({ GEMINI_API_KEY: "test-key" }) }));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
  ThinkingLevel: { LOW: "LOW" },
}));

import { estimatedInputUsd, generateJson } from "./flash-model";

const request = { instructions: "Write feedback.", contents: "user: ".repeat(4000), timeoutMs: 15_000 };
const answer = z.object({ fine: z.boolean() });

beforeEach(() => {
  generateContent.mockReset();
});

describe("generateJson", () => {
  it("counts an estimate of the prompt when the call times out, so the spend ceiling still sees it", async () => {
    generateContent.mockRejectedValue(new DOMException("The operation timed out.", "TimeoutError"));
    const run = await generateJson(answer, request);
    expect(run).toMatchObject({ ok: false, cause: "The operation timed out." });
    expect(run.costUsd).toBe(estimatedInputUsd(request));
    expect(run.costUsd).toBeGreaterThan(0);
  });

  it("keeps the measured cost when the answer isn't JSON", async () => {
    generateContent.mockResolvedValue({ text: "not json", usageMetadata: { promptTokenCount: 1000 } });
    const run = await generateJson(answer, request);
    expect(run).toMatchObject({ ok: false, cause: "answer did not match the schema" });
    expect(run.costUsd).toBeCloseTo(1000 * (1.5 / 1_000_000));
  });

  it("returns the parsed answer with its cost", async () => {
    generateContent.mockResolvedValue({
      text: '{"fine":true}',
      usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 10 },
    });
    expect(await generateJson(answer, request)).toMatchObject({
      ok: true,
      data: { fine: true },
      tokens: { input: 100, output: 10 },
    });
  });
});
