import { describe, expect, it } from "vitest";
import { BLACK, contrast, mix, untilContrast, WHITE } from "./colour";

describe("mix", () => {
  it("returns the ends at 0 and 1", () => {
    expect(mix("#ff9f7a", WHITE, 0)).toBe("#ff9f7a");
    expect(mix("#ff9f7a", WHITE, 1)).toBe(WHITE);
  });

  it("lands between the two in lightness", () => {
    const halfway = mix(BLACK, WHITE, 0.5);
    expect(contrast(halfway, BLACK)).toBeGreaterThan(3);
    expect(contrast(halfway, WHITE)).toBeGreaterThan(3);
  });

  it("refuses a typo instead of guessing a colour", () => {
    expect(() => mix("#ff9f7", WHITE, 0.5)).toThrow(/rrggbb/);
  });
});

describe("contrast", () => {
  it("matches WCAG's figures", () => {
    expect(contrast(BLACK, WHITE)).toBeCloseTo(21, 1);
    expect(contrast("#767676", WHITE)).toBeCloseTo(4.54, 1);
  });
});

describe("untilContrast", () => {
  it("leaves a colour that already passes alone", () => {
    expect(untilContrast("#1e1d47", WHITE, 4.5)).toBe("#1e1d47");
  });

  it("darkens a colour until white text on it reaches the ratio", () => {
    const fill = untilContrast("#7473c8", WHITE, 4.5);
    expect(contrast(fill, WHITE)).toBeGreaterThanOrEqual(4.5);
    expect(fill).not.toBe(BLACK);
  });
});
