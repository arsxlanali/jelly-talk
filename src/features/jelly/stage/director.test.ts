import { describe, expect, it } from "vitest";
import { cast } from "@/features/characters/cast";
import type { SceneFrame } from "../render/renderer";
import { StageDirector, type Beat } from "./director";

const looks = {
  pip: cast.pip.look,
  sterling: cast.sterling.look,
  bloop: cast.bloop.look,
  miso: cast.miso.look,
};
const walls = { pip: "#ffd36b", sterling: "#c7c4f5", bloop: "#f9a8c9", miso: "#f6c9a0" };
const place = { x: 0.4, y: 0, size: 0.4 };
const beat = (id: string, over: Partial<Beat> = {}): Beat => ({
  id,
  cast: ["pip"],
  world: "pip",
  word: "Hello",
  wide: place,
  narrow: place,
  ...over,
});

function run(d: StageDirector, seconds: number): SceneFrame {
  let frame = d.step(1 / 60);
  for (let t = 1 / 60; t < seconds; t += 1 / 60) frame = d.step(1 / 60);
  return frame;
}

const director = () => new StageDirector(looks, walls, () => 0.999);

describe("StageDirector", () => {
  it("starts with the lead in its place on a settled wall", () => {
    const d = director();
    d.setViewport(16 / 9, true);
    d.setBeat(beat("hello"));
    const frame = d.step(1 / 60);
    expect(frame.bodies).toHaveLength(1);
    expect(frame.bodies[0]?.at[0]).toBeCloseTo(0.4 * 3 * (16 / 9));
    expect(frame.wall?.from).toBe("#ffd36b");
    expect(frame.wall?.flood.radius).toBe(0);
    expect(frame.drops.length).toBeGreaterThan(0);
  });

  it("turns the lead into the next character, blending its shape, while the new colour floods the wall", () => {
    const d = director();
    d.setBeat(beat("hello"));
    run(d, 0.5);
    d.setBeat(beat("interview", { cast: ["sterling"], world: "sterling", word: "Interview" }));
    const during = run(d, 0.3);
    expect(during.bodies[0]).toMatchObject({ from: 0, to: 1 });
    expect(during.bodies[0]?.morph).toBeGreaterThan(0);
    expect(during.bodies[0]?.morph).toBeLessThan(1);
    expect(during.wall?.flood.radius).toBeGreaterThan(0);
    expect(during.wall).toMatchObject({
      from: "#ffd36b",
      to: "#c7c4f5",
      words: { from: "Hello", to: "Interview" },
    });
    const after = run(d, 3);
    expect(after.bodies[0]).toMatchObject({ from: 1, to: 1, morph: 1 });
    expect(after.wall).toMatchObject({ from: "#c7c4f5", words: { from: "Interview" } });
    expect(after.wall?.flood.radius).toBe(0);
  });

  it("splits the lead into the cast, side by side, and melts them back into one", () => {
    const d = director();
    d.setViewport(16 / 9, true);
    d.setBeat(beat("hello"));
    run(d, 0.5);
    d.setBeat(beat("cast", { cast: ["pip", "sterling", "bloop", "miso"] }));
    const born = d.step(1 / 60);
    expect(born.bodies.map((b) => b.to)).toEqual([0, 1, 2, 3]);
    // The new ones start as small pieces of the lead, still in its shape.
    expect(born.bodies[1]?.from).toBe(0);
    const row = run(d, 3).bodies;
    const xs = row.map((b) => b.at[0]);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    expect(row[1]?.size).toBeGreaterThan(0.2);

    d.setBeat(beat("back", { cast: ["pip"] }));
    expect(run(d, 4).bodies).toHaveLength(1);
  });

  it("finds who is under the pointer, in that character's own body units", () => {
    const d = director();
    d.setViewport(1, true);
    d.setBeat(beat("hello", { wide: { x: 0, y: 0, size: 0.5 } }));
    d.step(1 / 60);
    const hit = d.touchAt({ x: 0, y: 0 });
    expect(hit?.id).toBe("pip");
    expect(Math.abs(hit?.local.x ?? 9)).toBeLessThan(0.05);
    expect(d.touchAt({ x: 2.9, y: 2.9 })).toBeUndefined();
  });

  it("under reduced motion, jumps straight to each beat: no travel, flood or morph in between", () => {
    const d = director();
    d.setCalm(true);
    d.setBeat(beat("hello"));
    d.step(1 / 60);
    d.setBeat(
      beat("interview", {
        cast: ["sterling"],
        world: "sterling",
        word: "Interview",
        wide: { x: -0.4, y: 0, size: 0.4 },
      }),
    );
    const frame = run(d, 0.1);
    expect(frame.bodies[0]).toMatchObject({ from: 1, to: 1, morph: 1 });
    expect(frame.bodies[0]?.at[0]).toBeCloseTo(-0.4 * 3 * (16 / 9));
    expect(frame.wall?.from).toBe("#c7c4f5");
    expect(frame.drops).toEqual([]);
  });
});
