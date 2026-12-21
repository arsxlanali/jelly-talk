import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { earClip, earPairs, earVoices, soundContrasts } from "./sound-pairs";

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

describe("the Ear round", () => {
  it("plays six pairs per contrast in four voices: the plan's 192 clips", () => {
    const clips = soundContrasts
      .flatMap(earPairs)
      .flat()
      .flatMap((word) => earVoices.map((voice) => earClip(word, voice)));
    expect(clips).toHaveLength(192);
    expect(new Set(clips).size).toBe(192);
    // A word without its file is a round that can't be played: list the missing ones.
    expect(clips.filter((clip) => !existsSync(join("public", clip)))).toEqual([]);
  });

  it("serves a clip from a lowercase voice folder", () => {
    expect(earClip("sheep", "Kore")).toBe("/audio/bloop/words/kore/sheep.m4a");
  });
});
