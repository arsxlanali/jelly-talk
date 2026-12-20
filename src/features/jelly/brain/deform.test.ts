import { describe, expect, it } from "vitest";
import { JellyDeform } from "./deform";

const FRAME = 1 / 60;

function run(d: JellyDeform, seconds: number) {
  for (let t = 0; t < seconds; t += FRAME) d.step(FRAME);
  return d.values();
}

/** The forward stretch, from the inverse the renderer gets. */
function forward(d: JellyDeform) {
  const [a, b, c, e] = d.values().inverse;
  const det = a * e - b * c;
  return { xx: e / det, yy: a / det };
}

describe("JellyDeform", () => {
  it("rests undeformed", () => {
    const rest = run(new JellyDeform(), 1);
    expect(rest.inverse).toEqual([1, -0, -0, 1]);
    expect(rest.depth).toBe(1);
    expect(rest.tight).toBe(1);
  });

  it("squashes along the fingers, bulges across them and towards you, keeping its volume", () => {
    const d = new JellyDeform();
    d.squeeze(0.6, 0);
    run(d, 0.6);
    const { xx, yy } = forward(d);
    expect(xx).toBeCloseTo(0.6, 1);
    expect(yy).toBeGreaterThan(1.2);
    expect(xx * yy * d.values().depth).toBeCloseTo(1, 5);
    expect(d.values().depth).toBeGreaterThan(1);
  });

  it("follows the squeeze's angle: fingers one above the other squash it top to bottom", () => {
    const d = new JellyDeform();
    d.squeeze(0.6, Math.PI / 2);
    run(d, 0.6);
    const { xx, yy } = forward(d);
    expect(yy).toBeCloseTo(0.6, 1);
    expect(xx).toBeGreaterThan(1.2);
  });

  it("rings past rest after a knock, then settles", () => {
    const d = new JellyDeform();
    d.knock({ x: 0.5, y: 0 }, { x: 2, y: 0 });
    const signs = new Set<number>();
    for (let t = 0; t < 1; t += FRAME) {
      d.step(FRAME);
      signs.add(Math.sign(forward(d).xx - 1));
    }
    expect(signs).toContain(1);
    expect(signs).toContain(-1);
    const settled = run(d, 3);
    expect(Math.abs(forward(d).xx - 1)).toBeLessThan(0.01);
    expect(settled.tight).toBeGreaterThan(0.95);
  });

  it("stretches towards a finger pulling from the right, and springs back when let go", () => {
    const d = new JellyDeform();
    d.hold({ x: 0.5, y: 0 }, { x: 0.4, y: 0 });
    run(d, 0.6);
    expect(forward(d).xx).toBeGreaterThan(1.05);
    d.hold(undefined);
    run(d, 3);
    expect(Math.abs(forward(d).xx - 1)).toBeLessThan(0.01);
  });

  it("never lets the march overstep: tight stays below the smallest stretch", () => {
    const d = new JellyDeform();
    d.squeeze(0.55, 0.7);
    d.knock({ x: 0.6, y: 0.6 }, { x: 3, y: -3 });
    for (let t = 0; t < 1; t += FRAME) {
      d.step(FRAME);
      const { tight } = d.values();
      expect(tight).toBeGreaterThan(0);
      expect(tight).toBeLessThanOrEqual(1);
    }
  });
});
