import { describe, expect, it } from "vitest";
import { moodFromLine } from "./mood-from-line";

describe("moodFromLine", () => {
  it("finds the mood cue in what the character says", () => {
    expect(moodFromLine("Wait, what? You ate the whole cake?")).toBe("surprised");
    expect(moodFromLine("Haha, that's the best excuse I've heard.")).toBe("happy");
    expect(moodFromLine("Well done, that was a full sentence.")).toBe("encouraging");
    expect(moodFromLine("Ugh, you went to the beach without me?")).toBe("sad");
    expect(moodFromLine("Hmm, a salad for dinner. If you say so.")).toBe("skeptical");
  });

  it("lets the last cue in the line win", () => {
    expect(moodFromLine("No way! Well done.")).toBe("encouraging");
    expect(moodFromLine("Well done... wait, really?")).toBe("surprised");
  });

  it("returns nothing when there is no cue, so the face keeps its mood", () => {
    expect(moodFromLine("So what did you have for breakfast")).toBeUndefined();
  });

  it("matches whole words only", () => {
    expect(moodFromLine("Your waitress was coolly polite")).toBeUndefined();
  });
});
