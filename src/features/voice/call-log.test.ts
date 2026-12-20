import { describe, expect, it } from "vitest";
import { appendTranscript, percentile } from "./call-log";

describe("appendTranscript", () => {
  it("joins consecutive chunks from the same speaker into one line", () => {
    const lines = appendTranscript(appendTranscript([], "character", " Hi, I'm"), "character", " Pip!");
    expect(lines).toEqual([{ speaker: "character", text: "Hi, I'm Pip!" }]);
  });

  it("starts a new line when the speaker changes", () => {
    const lines = appendTranscript([{ speaker: "character", text: "How was your day?" }], "user", " Good");
    expect(lines).toEqual([
      { speaker: "character", text: "How was your day?" },
      { speaker: "user", text: "Good" },
    ]);
  });
});

describe("percentile", () => {
  it("returns undefined without samples", () => {
    expect(percentile([], 50)).toBeUndefined();
  });

  it("uses nearest rank on unsorted input", () => {
    const samples = [900, 300, 700, 500, 1100, 400, 600, 800, 1000, 200];
    expect(percentile(samples, 50)).toBe(600);
    expect(percentile(samples, 90)).toBe(1000);
    expect(percentile([450], 90)).toBe(450);
  });
});
