import { describe, expect, it } from "vitest";
import { cast, type CastId } from "@/features/characters/cast";
import { StageDirector, type Beat } from "./director";

const looks = {
  pip: cast.pip.look,
  sterling: cast.sterling.look,
  bloop: cast.bloop.look,
  miso: cast.miso.look,
};
const walls = { pip: "#ffd36b", sterling: "#c7c4f5", bloop: "#f9a8c9", miso: "#f6c9a0" };
const ids: readonly CastId[] = ["pip", "sterling", "bloop", "miso"];

/** A small seeded generator, so a failure replays exactly. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 2 ** 32;
    return state / 2 ** 32;
  };
}

function numbersIn(value: unknown, out: number[] = []): number[] {
  if (typeof value === "number") out.push(value);
  else if (Array.isArray(value)) value.forEach((item) => numbersIn(item, out));
  else if (value && typeof value === "object") Object.values(value).forEach((item) => numbersIn(item, out));
  return out;
}

describe("StageDirector under a reader scrolling about", () => {
  it.each([1, 2, 3, 4, 5])("never draws a NaN (seed %i)", (seed) => {
    const random = seeded(seed);
    const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)] ?? (list[0] as T);
    const d = new StageDirector(looks, walls, random);
    d.setViewport(16 / 9, true);
    const beat = (n: number): Beat => {
      const lead = pick(ids);
      const row = random() < 0.3;
      const place = { x: random() * 2 - 1, y: random() * 2 - 1, size: 0.2 + random() * 0.4 };
      return { id: `b${n}`, cast: row ? ids : [lead], world: lead, word: "Word", wide: place, narrow: place };
    };
    d.setBeat(beat(0));
    for (let frame = 1; frame < 3000; frame++) {
      if (random() < 0.01) d.setBeat(beat(frame));
      if (random() < 0.02) d.setSpotlight(random() < 0.3 ? undefined : pick(ids));
      if (random() < 0.05) d.setViewport(0.4 + random() * 2, random() < 0.5);
      const y = random() * 6 - 3;
      d.setObstacles(
        random() < 0.5 ? [{ left: -2 + random(), right: 2, bottom: y, top: y + random() * 2 }] : [],
      );
      const step = d.step(random() < 0.05 ? 0.25 : 1 / 60);
      const bad = numbersIn(step).filter((n) => !Number.isFinite(n));
      expect(bad, `frame ${frame}`).toEqual([]);
    }
  });
});
