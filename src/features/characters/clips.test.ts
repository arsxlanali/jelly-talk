import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { earLines } from "./ear-lines";
import { reactionLines } from "./reactions";

/** Every `clip` in a file of lines, however the lines are grouped. */
function clipsIn(lines: unknown): string[] {
  if (typeof lines !== "object" || lines === null) return [];
  if ("clip" in lines && typeof lines.clip === "string") return [lines.clip];
  return Object.values(lines).flatMap(clipsIn);
}

describe("recorded lines", () => {
  // A line without its file is a character who moves his mouth in silence: list the missing ones.
  // Record them with scripts/generate-reaction-clips.mjs.
  it.each([
    ["what the characters say to a touch", reactionLines, 34],
    ["what Bloop says in the Ear round", earLines, 31],
  ])("has a clip for %s, each used once", (_, lines, count) => {
    const clips = clipsIn(lines);
    expect(clips).toHaveLength(count);
    expect(new Set(clips).size).toBe(count);
    expect(clips.filter((clip) => !existsSync(join("public", clip)))).toEqual([]);
  });
});
