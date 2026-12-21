import { describe, expect, it } from "vitest";
import { soundContrasts } from "./sound-pairs";

describe("soundContrasts", () => {
  const words = soundContrasts.flatMap(({ pairs }) => pairs.flat());

  it("has ten pairs in each of the four contrasts: the sound test's 80 words", () => {
    expect(soundContrasts.map(({ pairs }) => pairs.length)).toEqual([10, 10, 10, 10]);
    expect(words).toHaveLength(80);
  });

  it("uses every word once, so a recording names one clip and one pair", () => {
    expect(new Set(words).size).toBe(words.length);
  });

  it("keeps words plain: lowercase letters only, as the card and the clip file name show them", () => {
    for (const word of words) expect(word).toMatch(/^[a-z]+$/);
  });
});
