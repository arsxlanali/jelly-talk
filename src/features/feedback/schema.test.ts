import { describe, expect, it } from "vitest";
import { callResultSchema, modelFeedbackSchema } from "./schema";

const fix = { said: "I go to the market", better: "I went to the market", why: "It already happened." };
const answer = {
  fixes: [fix],
  bestSentence: "I'd have been less nervous if I'd rehearsed it.",
  spokenRange: null,
  report: {
    fluency: "Easy pace.",
    grammar: "Accurate.",
    vocabulary: "Wide.",
    nextTime: "Tell a longer story.",
  },
};

describe("modelFeedbackSchema", () => {
  it("accepts an answer with no fixes: correct English is a result, not a failed parse", () => {
    expect(modelFeedbackSchema.safeParse({ ...answer, fixes: [] }).success).toBe(true);
  });

  it("still holds the model to 3 fixes at most", () => {
    expect(modelFeedbackSchema.safeParse({ ...answer, fixes: [fix, fix, fix, fix] }).success).toBe(false);
  });
});

describe("callResultSchema", () => {
  it("carries a ready result with no fixes to the browser", () => {
    const result = {
      status: "ready",
      characterId: "pip",
      feedback: { ...answer, fixes: [], fillers: [], report: null },
    };
    expect(callResultSchema.safeParse(result).success).toBe(true);
  });
});
