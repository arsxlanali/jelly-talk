import { describe, expect, it } from "vitest";
import { cast, type CastId } from "@/features/characters/cast";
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

  it("keeps the loose drops low in a room, clear of the call's name and goal above the star", () => {
    const highest = (over: Partial<Beat>) => {
      const d = director();
      d.setViewport(16 / 9, true);
      d.setBeat(beat("call", over));
      run(d, 2);
      const heights = Array.from({ length: 3600 }, () => d.step(1 / 60).drops.map((drop) => drop[1])).flat();
      return Math.max(...heights);
    };
    expect(highest({ room: "hotel" })).toBeLessThan(highest({}) * 0.6);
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

  it("is pushed aside and squashed by text running into it, then springs back once it has passed", () => {
    const d = director();
    d.setViewport(16 / 9, true);
    d.setBeat(beat("hello"));
    run(d, 1);
    // Where it stands, without the idle bob.
    const standing = () => d.placements()[0] ?? { x: 0, y: 0, size: 0 };
    const rest = standing();
    // A text box coming down onto the top of the body.
    d.setObstacles([{ left: rest.x - 2, right: rest.x + 2, bottom: rest.y + 0.3, top: rest.y + 3 }]);
    run(d, 0.6);
    expect(standing().y).toBeLessThan(rest.y - 0.1);
    expect(d.pressOn()[0]).toBeGreaterThan(0.2);
    d.setObstacles([]);
    run(d, 2);
    expect(standing().y).toBeCloseTo(rest.y, 2);
    expect(d.pressOn()).toEqual([]);
  });

  it("is a character select on a ring: the pick at the front, big, the rest round it, the drops around it", () => {
    const d = director();
    d.setViewport(16 / 9, true);
    d.setBeat(beat("cast", { cast: ["pip", "sterling", "bloop", "miso"], wide: { x: 0, y: 0, size: 0.5 } }));
    d.setSpotlight("bloop");
    run(d, 4);
    const at = (id: string) => d.placements().find((placed) => placed.id === id);
    const [pip, sterling, bloop, miso] = [at("pip"), at("sterling"), at("bloop"), at("miso")];
    if (!pip || !sterling || !bloop || !miso) throw new Error("someone left the stage");
    // Bloop at the front and middle; its neighbours in the cast to its left and right; Pip, opposite, at the back.
    expect(bloop.x).toBeCloseTo(0, 1);
    expect(bloop.z).toBeCloseTo(0, 1);
    expect(bloop.size).toBeGreaterThan(sterling.size * 1.5);
    expect(sterling.x).toBeLessThan(bloop.x);
    expect(miso.x).toBeGreaterThan(bloop.x);
    expect(pip.z).toBeLessThan(sterling.z);
    expect(pip.y).toBeGreaterThan(sterling.y);
    const drops = d.step(1 / 60).drops;
    const middle = drops.reduce((sum, drop) => sum + drop[0], 0) / drops.length;
    expect(Math.abs(middle - bloop.x)).toBeLessThan(bloop.size);
    const podiums = d.step(1 / 60).wall?.podiums ?? [];
    expect(podiums).toHaveLength(4);
    // The pick's podium is lit and taller than the others.
    const lit = podiums.reduce((best, podium) => (podium.lit > best.lit ? podium : best));
    expect(lit.x).toBeCloseTo(bloop.x, 1);
    expect(lit.top - lit.bottom).toBeGreaterThan(
      Math.max(...podiums.filter((p) => p !== lit).map((p) => p.top - p.bottom)),
    );

    // Picking Miso turns the ring one step the short way: Miso comes to the front, Bloop goes round to the left.
    d.setSpotlight("miso");
    run(d, 4);
    expect(at("miso")?.z ?? -1).toBeCloseTo(0, 1);
    expect(at("bloop")?.x ?? 1).toBeLessThan(0);
  });

  it("greys locked friends while they wait, gives the pick half its colour back, and greys nobody outside a select", () => {
    const d = director();
    d.setViewport(16 / 9, true);
    d.setLocked(["sterling", "bloop", "miso"]);
    d.setBeat(beat("cast", { cast: ["pip", "sterling", "bloop", "miso"], wide: { x: 0, y: 0, size: 0.5 } }));
    d.setSpotlight("bloop");
    const greyOf = (frame: SceneFrame, id: CastId) =>
      frame.bodies.find((body) => body.to === d.lookOrder.indexOf(id))?.grey ?? -1;
    const picked = run(d, 3);
    expect(greyOf(picked, "pip")).toBeCloseTo(0, 2);
    expect(greyOf(picked, "sterling")).toBeGreaterThan(greyOf(picked, "bloop"));
    expect(greyOf(picked, "bloop")).toBeGreaterThan(0.2);

    d.setSpotlight(undefined);
    expect(greyOf(run(d, 3), "sterling")).toBeCloseTo(0, 2);
  });

  it("keeps the whole select on a phone's narrow screen, and shrinks the friends back in a call", () => {
    const d = director();
    const aspect = 0.46;
    d.setViewport(aspect, false);
    d.setBeat(
      beat("cast", { cast: ["pip", "sterling", "bloop", "miso"], narrow: { x: 0, y: 0.1, size: 0.34 } }),
    );
    d.setSpotlight("pip");
    run(d, 3);
    const halfWidth = 3 * aspect;
    for (const placed of d.placements())
      expect(Math.abs(placed.x) + placed.size * 0.8).toBeLessThan(halfWidth);
    const before = d.placements().find((placed) => placed.id === "miso")?.size ?? 0;
    d.setFocus(true);
    run(d, 3);
    expect(d.placements().find((placed) => placed.id === "miso")?.size ?? 1).toBeLessThan(before);
  });

  it("lets go of a character that text was pressing when the lead turned into someone else", () => {
    const d = director();
    d.setViewport(16 / 9, true);
    const pip = beat("hello");
    d.setBeat(pip);
    run(d, 0.5);
    const at = d.starPlacement();
    d.setObstacles([{ left: -6, right: (at?.x ?? 0) - 0.2, bottom: -2, top: 2 }]);
    const pressed = run(d, 1);
    expect(pressed.bodies[0]?.pose.deform.inverse[0]).toBeGreaterThan(1.1);

    // The reader scrolls on mid-press: the next friend takes over, the text goes, and Pip comes back later.
    d.setBeat(beat("interview", { cast: ["sterling"], world: "sterling" }));
    run(d, 1);
    d.setObstacles([]);
    run(d, 2);
    d.setBeat(pip);
    const back = run(d, 6);
    expect(back.bodies[0]).toMatchObject({ from: 0, to: 0 });
    expect(back.bodies[0]?.pose.deform.inverse[0]).toBeCloseTo(1, 1);
    expect(back.bodies[0]?.pose.blush).toBeLessThan(0.6);
  });
});
