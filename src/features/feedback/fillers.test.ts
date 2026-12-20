import { describe, expect, it } from "vitest";
import { countFillers, learnerWordCount } from "./fillers";

const line = (speaker: "user" | "character", text: string) => ({ speaker, text });

describe("countFillers", () => {
  it("counts only the learner's fillers, most used first", () => {
    const lines = [
      line("user", "Um, I went to the, uh, market. Um, you know, it was busy."),
      line("character", "Um, you went to the market? You know, I love markets."),
      line("user", "Yes, um, I bought kind of a lot."),
    ];
    expect(countFillers(lines)).toEqual([
      { word: "um", count: 3 },
      { word: "uh", count: 1 },
      { word: "you know", count: 1 },
      { word: "kind of", count: 1 },
    ]);
  });

  it("matches whole words, so an umbrella is not an um", () => {
    expect(countFillers([line("user", "I forgot my umbrella and my erm, hmmm")])).toEqual([
      { word: "erm", count: 1 },
    ]);
  });

  it("leaves out 'like', which is often real content", () => {
    expect(countFillers([line("user", "I like tea, like, a lot")])).toEqual([]);
  });
});

describe("learnerWordCount", () => {
  it("counts the learner's words only", () => {
    expect(learnerWordCount([line("user", "I went home."), line("character", "Nice, tell me more!")])).toBe(
      3,
    );
  });
});
