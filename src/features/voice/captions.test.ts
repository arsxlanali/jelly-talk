import { describe, expect, it } from "vitest";
import { CaptionTrack, captionWindow } from "./captions";

/** Chunks and "audio received" values from a measured test call (DEVLOG 2026-12-19). */
const measuredTurn: [string, number][] = [
  ["Well, hello! I ", 0],
  ["am Pip,", 0.72],
  [" your squishy", 1.72],
  [" best friend,", 2.72],
  [" and my notepad", 3.72],
];

function track(): CaptionTrack {
  const caption = new CaptionTrack();
  for (const [chunk, received] of measuredTurn) caption.add(chunk, received);
  return caption;
}

describe("CaptionTrack", () => {
  it("joins chunks into words, including words split across chunks", () => {
    expect(track().at(10).words).toEqual(
      "Well, hello! I am Pip, your squishy best friend, and my notepad".split(" "),
    );
  });

  it("follows the audio played, word by word", () => {
    const caption = track();
    expect(caption.at(0).current).toBe(0); // "Well,"
    expect(caption.at(0.8).words[caption.at(0.8).current]).toBe("am");
    expect(caption.at(1.8).words[caption.at(1.8).current]).toBe("your");
    expect(caption.at(3.3).words[caption.at(3.3).current]).toBe("friend,");
  });

  it("has no current word before the audio starts", () => {
    const caption = new CaptionTrack();
    caption.add("Hi there", 0.5);
    expect(caption.at(0).current).toBe(-1);
  });
});

describe("captionWindow", () => {
  const words = "One two three. Four five six seven. Eight nine ten eleven twelve thirteen fourteen.".split(
    " ",
  );

  it("shows the line from its start, plus the words that arrived just ahead of the voice", () => {
    expect(captionWindow({ words, current: 2 }, 200)).toEqual({ words: words.slice(0, 11), current: 2 });
  });

  it("starts at a sentence when trimming, and keeps the current word in view", () => {
    const window = captionWindow({ words, current: 9 }, 40);
    expect(window.words[0]).toBe("Eight");
    expect(window.words[window.current]).toBe("ten");
  });
});
