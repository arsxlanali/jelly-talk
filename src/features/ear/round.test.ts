import { describe, expect, it } from "vitest";
import { earPairs, earVoices, soundContrasts } from "@/features/characters/sound-pairs";
import {
  bloopMood,
  buildEarRound,
  EAR_GOES,
  earMarks,
  earResult,
  hitsInARow,
  missesInARow,
  type EarGo,
} from "./round";

/** A repeatable stand-in for Math.random (mulberry32). */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const [shipSheep] = soundContrasts;
if (!shipSheep) throw new Error("sound-pairs.ts lists no contrasts");

const count = <T>(items: readonly T[], item: T) => items.filter((other) => other === item).length;

/** A go for a word and its partner, in one voice. */
const go = (word: string, partner: string): EarGo => ({ word, options: [word, partner], voice: "Kore" });

describe("buildEarRound", () => {
  it.each(soundContrasts.map((contrast) => [contrast.label, contrast] as const))(
    "%s: plays every word, none more than twice, never twice in a row or in the same voice",
    (_, contrast) => {
      for (let seed = 1; seed <= 50; seed++) {
        const goes = buildEarRound(contrast, seeded(seed));
        const words = goes.map((go) => go.word);
        expect(goes).toHaveLength(EAR_GOES);
        for (const word of earPairs(contrast).flat()) expect(count(words, word)).toBeGreaterThanOrEqual(1);
        for (const word of words) expect(count(words, word)).toBeLessThanOrEqual(2);
        for (let i = 1; i < goes.length; i++) expect(words[i]).not.toBe(words[i - 1]);
        expect(new Set(goes.map((go) => `${go.word}/${go.voice}`)).size).toBe(EAR_GOES);
      }
    },
  );

  it("lets each of the four voices speak four times", () => {
    const voices = buildEarRound(shipSheep, seeded(3)).map((go) => go.voice);
    for (const voice of earVoices) expect(count(voices, voice)).toBe(EAR_GOES / earVoices.length);
  });

  it("keeps the buttons in the pair's own order", () => {
    for (const go of buildEarRound(shipSheep, seeded(9))) {
      expect(earPairs(shipSheep).some(([a, b]) => go.options[0] === a && go.options[1] === b)).toBe(true);
      expect(go.options).toContain(go.word);
    }
  });
});

describe("earResult", () => {
  it("counts the right answers and lists each mixed-up word once, in order", () => {
    const result = earResult([
      { go: go("ship", "sheep"), picked: "sheep" },
      { go: go("fill", "feel"), picked: "fill" },
      { go: go("bit", "beat"), picked: "beat" },
      { go: go("ship", "sheep"), picked: "sheep" },
    ]);
    expect(result).toEqual({
      right: 1,
      of: 4,
      mixedUp: [
        { word: "ship", heardAs: "sheep", voice: "Kore" },
        { word: "bit", heardAs: "beat", voice: "Kore" },
      ],
    });
  });

  it("has nothing to replay after a perfect round", () => {
    expect(earResult([{ go: go("ship", "sheep"), picked: "ship" }]).mixedUp).toEqual([]);
  });
});

describe("bloopMood", () => {
  const right = { go: go("ship", "sheep"), picked: "ship" };
  const wrong = { go: go("ship", "sheep"), picked: "sheep" };
  const after = (...answers: (typeof right)[]) => bloopMood({ step: "answered", answers });

  it("counts only the misses since the last right answer", () => {
    expect(missesInARow([])).toBe(0);
    expect(missesInARow([wrong, right, wrong, wrong])).toBe(2);
    expect(missesInARow([wrong, wrong, right])).toBe(0);
  });

  it("droops, squints, then gets grumpy as misses pile up", () => {
    expect(after(right, wrong)).toBe("sad");
    expect(after(wrong, wrong)).toBe("skeptical");
    expect(after(wrong, wrong, wrong)).toBe("grumpy");
    expect(after(wrong, wrong, wrong, wrong, wrong)).toBe("grumpy");
  });

  it("is happy again the moment you get one right", () => {
    expect(after(wrong, wrong, wrong, right)).toBe("happy");
  });

  it("listens while a word plays and cheers a good round", () => {
    expect(bloopMood({ step: "listening", playing: true })).toBe("listening");
    expect(bloopMood({ step: "listening", playing: false })).toBeUndefined();
    expect(bloopMood({ step: "result", result: { right: 12, of: 16, mixedUp: [] } })).toBe("happy");
    expect(bloopMood({ step: "result", result: { right: 11, of: 16, mixedUp: [] } })).toBe("encouraging");
  });
});

describe("the streak and the progress marks", () => {
  const right = { go: go("ship", "sheep"), picked: "ship" };
  const wrong = { go: go("ship", "sheep"), picked: "sheep" };

  it("counts only the right answers since the last miss", () => {
    expect(hitsInARow([])).toBe(0);
    expect(hitsInARow([right, right, wrong, right, right, right])).toBe(3);
    expect(hitsInARow([right, right, wrong])).toBe(0);
  });

  it("marks each answered go in order, right or wrong", () => {
    expect(earMarks([right, wrong, right])).toEqual(["right", "wrong", "right"]);
    expect(earMarks([])).toEqual([]);
  });
});
