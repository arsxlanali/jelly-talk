import { describe, expect, it } from "vitest";
import { earLines } from "@/features/characters/ear-lines";
import { bloopSays, sayingMs, type EarSayMoment } from "./bloop-says";

const never = () => 0.99;
const always = () => 0;
const none = new Set<string>();

const answered = (over: Partial<Extract<EarSayMoment, { step: "answered" }>>): EarSayMoment => ({
  step: "answered",
  right: true,
  hitsInARow: 1,
  missesInARow: 0,
  contrast: "ship_sheep",
  ...over,
});

describe("bloopSays", () => {
  it("always gives the pair's mouth tip after a miss, sometimes after a jab at the words", () => {
    const miss = answered({ right: false, hitsInARow: 0, missesInARow: 1, contrast: "berry_very" });
    const plain = bloopSays(miss, none, never);
    expect(plain).toHaveLength(1);
    expect(earLines.tips.berry_very).toContainEqual(plain[0]);
    const jab = bloopSays(miss, none, always);
    expect(earLines.jabs).toContainEqual(jab[0]);
    expect(earLines.tips.berry_very).toContainEqual(jab[1]);
  });

  it("blames the pair and points at Slower on the third miss in a row", () => {
    const saying = bloopSays(answered({ right: false, hitsInARow: 0, missesInARow: 3 }), none, always);
    expect(saying[0]).toEqual(earLines.ganging);
    expect(earLines.tips.ship_sheep).toContainEqual(saying[1]);
  });

  it("always cheers a streak, and only sometimes a plain right answer", () => {
    expect(bloopSays(answered({ hitsInARow: 5 }), none, never)).toEqual([earLines.streak[5]]);
    expect(bloopSays(answered({ hitsInARow: 2 }), none, never)).toEqual([]);
    expect(earLines.right).toContainEqual(bloopSays(answered({ hitsInARow: 2 }), none, always)[0]);
  });

  it("doesn't repeat a line this round while another is left", () => {
    const said = new Set(earLines.right.slice(0, -1).map((line) => line.text));
    expect(bloopSays(answered({ hitsInARow: 1 }), said, always)).toEqual([earLines.right.at(-1)]);
  });

  it("sums the round up by how it went", () => {
    const { perfect, great, solid, rough } = earLines.result;
    expect(bloopSays({ step: "result", right: 16, of: 16 }, none)).toEqual([perfect]);
    expect(bloopSays({ step: "result", right: 12, of: 16 }, none)).toEqual([great]);
    expect(bloopSays({ step: "result", right: 8, of: 16 }, none)).toEqual([solid]);
    expect(bloopSays({ step: "result", right: 7, of: 16 }, none)).toEqual([rough]);
  });
});

describe("sayingMs", () => {
  it("takes no time for silence and at least a moment for a short line", () => {
    expect(sayingMs([])).toBe(0);
    expect(sayingMs([earLines.right[0] ?? earLines.ganging])).toBe(1200);
    expect(sayingMs([earLines.ganging, earLines.ganging])).toBeGreaterThan(sayingMs([earLines.ganging]));
  });
});
