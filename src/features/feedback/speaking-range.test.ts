import { describe, expect, it } from "vitest";
import { callFeedbackSchema, modelFeedbackSchema } from "./schema";
import { speakingRange } from "./speaking-range";

const evidence = "Yesterday I went to the market with my sister.";

describe("speakingRange", () => {
  it("shows two neighbouring bands as a likely range", () => {
    expect(speakingRange({ low: "A2", high: "B1", evidence })).toEqual({ label: "Likely A2–B1", evidence });
  });

  it("puts an inverted range in order", () => {
    expect(speakingRange({ low: "B2", high: "B1", evidence })?.label).toBe("Likely B1–B2");
  });

  it("says around one band when both ends agree", () => {
    expect(speakingRange({ low: "B1", high: "B1", evidence })?.label).toBe("Around B1");
  });

  it("drops a range too wide to mean anything", () => {
    expect(speakingRange({ low: "A2", high: "B2", evidence })).toBeNull();
    expect(speakingRange({ low: "C2", high: "A1", evidence })).toBeNull();
  });

  it("shows nothing without a range or without a line to back it", () => {
    expect(speakingRange(null)).toBeNull();
    expect(speakingRange(undefined)).toBeNull();
    expect(speakingRange({ low: "A2", high: "B1", evidence: "   " })).toBeNull();
  });

  it("trims the quoted line", () => {
    expect(speakingRange({ low: "A2", high: "B1", evidence: `  ${evidence} ` })?.evidence).toBe(evidence);
  });
});

const fix = { said: "I goed", better: "I went", why: "Go is irregular." };
const report = { fluency: "f", grammar: "g", vocabulary: "v", nextTime: "n" };

describe("feedback schemas", () => {
  it("asks the model for a range, or null when there is too little to go on", () => {
    const base = { fixes: [fix], bestSentence: null, report };
    expect(modelFeedbackSchema.safeParse({ ...base, spokenRange: null }).success).toBe(true);
    expect(modelFeedbackSchema.safeParse(base).success).toBe(false);
  });

  it("rejects a band that isn't CEFR", () => {
    const parsed = modelFeedbackSchema.safeParse({
      fixes: [fix],
      bestSentence: null,
      report,
      spokenRange: { low: "B3", high: "C1", evidence },
    });
    expect(parsed.success).toBe(false);
  });

  it("still reads calls saved before the range existed", () => {
    const stored = { fixes: [fix], bestSentence: null, report, fillers: [] };
    expect(callFeedbackSchema.safeParse(stored).success).toBe(true);
  });
});
