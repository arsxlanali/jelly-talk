import { describe, expect, it } from "vitest";
import { contrast } from "@/lib/colour";
import { cast, castIds } from "./cast";
import { worldColours, worldCss, type WorldColours } from "./palette";

// [foreground, background, minimum]: 4.5 for text, 3 for the rim that outlines a control.
const pairs: [keyof WorldColours, keyof WorldColours, number][] = [
  ["ink", "tint", 4.5],
  ["muted", "tint", 4.5],
  ["ink", "card", 4.5],
  ["muted", "card", 4.5],
  ["ink", "soft", 4.5],
  ["onFill", "fill", 4.5],
  ["rim", "tint", 3],
  // The landing's walls are bright: the page text sits right on them.
  ["ink", "wall", 4.5],
  ["muted", "wall", 4.5],
];

describe("character worlds", () => {
  it.each(castIds)("%s meets AA for every text pair and 3:1 for the rim", (id) => {
    const colours = worldColours(cast[id].palette);
    for (const [fg, bg, minimum] of pairs) {
      expect(contrast(colours[fg], colours[bg]), `${id}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(minimum);
    }
  });

  it("writes one rule per character, Pip's also the page default", () => {
    const css = worldCss(Object.fromEntries(castIds.map((id) => [id, cast[id].palette])));
    expect(css.split("\n")).toHaveLength(castIds.length);
    expect(css).toMatch(/^:root,\[data-world="pip"\]\{--world-wall:#ffd36b;/);
    expect(css.match(/--world-[a-z-]+:#[0-9a-f]{6};/g)).toHaveLength(castIds.length * 11);
  });
});
