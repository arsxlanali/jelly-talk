import { describe, expect, it } from "vitest";
import { characterIdSchema } from "@/features/characters/cast";
import { travelSceneSchema } from "@/features/characters/travel-scenes";
import { MAX_PROPS } from "../render/shader";
import { Furniture } from "./furniture";

const FRAME = 1 / 60;
const desk = { wide: true, aspect: 1.6, calm: false };

function run(furniture: Furniture, seconds: number, layout = desk) {
  let frames = furniture.step(0, layout);
  for (let t = 0; t < seconds; t += FRAME) frames = furniture.step(FRAME, layout);
  return frames;
}

describe("Furniture", () => {
  it("has nothing until a room is set", () => {
    expect(run(new Furniture(), 1)).toEqual([]);
  });

  it("pops a room in past full size, like jelly, then settles", () => {
    const furniture = new Furniture();
    furniture.setRoom("pip");
    const sizes: number[] = [];
    for (let t = 0; t < 1.5; t += FRAME) sizes.push(furniture.step(FRAME, desk)[3]?.size[0] ?? 0);
    const full = 0.3; // the jar on the shelf, a sphere
    expect(Math.max(...sizes)).toBeGreaterThan(full * 1.05);
    expect(sizes.at(-1)).toBeCloseTo(full, 2);
  });

  it("pops the room out when the call ends", () => {
    const furniture = new Furniture();
    furniture.setRoom("pip");
    run(furniture, 1.5);
    furniture.setRoom(undefined);
    expect(run(furniture, 1.5)).toEqual([]);
  });

  it("sets out fewer, smaller pieces on a phone, and stands still under reduced motion", () => {
    const furniture = new Furniture();
    furniture.setRoom("pip");
    const phone = { wide: false, aspect: 0.46, calm: true };
    const first = furniture.step(FRAME, phone);
    const onDesk = new Furniture();
    onDesk.setRoom("pip");
    expect(first.length).toBeGreaterThan(0);
    expect(first.length).toBeLessThan(run(onDesk, 1.5).length);
    expect(furniture.step(1, phone)).toEqual(first);
  });

  it("fits every room in the shader's furniture slots, on a desktop and a phone", () => {
    for (const layout of [desk, { wide: false, aspect: 0.46, calm: true }]) {
      for (const caller of [...characterIdSchema.options, ...travelSceneSchema.options]) {
        const furniture = new Furniture();
        furniture.setRoom(caller);
        const pieces = run(furniture, 1.5, layout).length;
        expect(pieces, `${caller} has a room`).toBeGreaterThan(0);
        expect(pieces, `${caller}'s room fits`).toBeLessThanOrEqual(MAX_PROPS);
      }
    }
  });

  it("has no room for Bloop, who plays on a bare stage", () => {
    const furniture = new Furniture();
    furniture.setRoom("bloop");
    expect(run(furniture, 1)).toEqual([]);
  });
});
