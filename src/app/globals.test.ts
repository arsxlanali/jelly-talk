import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Reads the worlds from globals.css itself, so the test can never drift from the shipped values.
const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

function worlds(): Map<string, Map<string, string>> {
  const found = new Map<string, Map<string, string>>();
  for (const block of css.matchAll(/\[data-world="(\w+)"\]\s*\{([^}]*)\}/g)) {
    const [, name = "", body = ""] = block;
    const tokens = new Map(
      [...body.matchAll(/--world-([a-z-]+):\s*(#[0-9a-f]{6})/gi)].map(([, k = "", v = ""]) => [k, v]),
    );
    found.set(name, tokens);
  }
  return found;
}

/** WCAG 2.x relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const channel = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

// [foreground, background, minimum]: 4.5 for text, 3 for the rim that outlines a control.
const pairs: [string, string, number][] = [
  ["ink", "tint", 4.5],
  ["muted", "tint", 4.5],
  ["ink", "card", 4.5],
  ["muted", "card", 4.5],
  ["ink", "soft", 4.5],
  ["on-fill", "fill", 4.5],
  ["rim", "tint", 3],
  // The landing's walls are bright: the page text sits right on them.
  ["ink", "wall", 4.5],
  ["muted", "wall", 4.5],
];

describe("character worlds", () => {
  const all = worlds();

  it("defines a world for every character, with every token", () => {
    expect([...all.keys()]).toEqual(["pip", "sterling", "bloop", "miso"]);
    for (const tokens of all.values()) expect(tokens.size).toBe(11);
  });

  it.each([...all.keys()])("%s meets AA for every text pair and 3:1 for the rim", (name) => {
    const tokens = all.get(name) ?? new Map<string, string>();
    for (const [fg, bg, minimum] of pairs) {
      const ratio = contrast(tokens.get(fg) ?? "#000000", tokens.get(bg) ?? "#000000");
      expect(ratio, `${name}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(minimum);
    }
  });
});
