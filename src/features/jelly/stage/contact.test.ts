import { describe, expect, it } from "vitest";
import { deepestContact } from "./contact";

const box = { left: -1, bottom: 1, right: 1, top: 2 };

describe("deepestContact", () => {
  it("is nothing while the body is clear of every box", () => {
    expect(deepestContact({ x: 0, y: 0 }, 0.5, [box])).toBeUndefined();
  });

  it("pushes a body down and away from a box coming in from above", () => {
    const contact = deepestContact({ x: 0, y: 0.8 }, 0.5, [box]);
    expect(contact?.depth).toBeCloseTo(0.3);
    expect(contact?.push).toEqual({ x: 0, y: -1 });
    expect(contact?.at).toEqual({ x: 0, y: 1 });
  });

  it("pushes out through the nearest side when the centre is inside a box", () => {
    const contact = deepestContact({ x: 0.9, y: 1.5 }, 0.5, [box]);
    expect(contact?.push).toEqual({ x: 1, y: 0 });
    expect(contact?.depth).toBeCloseTo(0.6);
  });

  it("keeps the deepest of several boxes", () => {
    const far = { left: 5, bottom: 5, right: 6, top: 6 };
    const side = { left: 0.1, bottom: -1, right: 2, top: 1 };
    const contact = deepestContact({ x: 0, y: 0.8 }, 0.5, [far, box, side]);
    expect(contact?.push.x).toBeCloseTo(-1);
    expect(contact?.depth).toBeCloseTo(0.4);
  });
});
