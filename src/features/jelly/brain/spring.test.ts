import { describe, expect, it } from "vitest";
import { spring, stepSpring } from "./spring";

function run(stiffness: number, damping: number, seconds: number, dt = 1 / 60) {
  const s = spring(0);
  let peak = 0;
  for (let t = 0; t < seconds; t += dt) {
    stepSpring(s, 1, stiffness, damping, dt);
    peak = Math.max(peak, s.value);
  }
  return { s, peak };
}

describe("stepSpring", () => {
  it("settles on its target", () => {
    const { s } = run(120, 9, 3);
    expect(s.value).toBeCloseTo(1, 3);
    expect(Math.abs(s.velocity)).toBeLessThan(1e-3);
  });

  it("overshoots when under-damped (the jelly wobble) and not when critically damped", () => {
    expect(run(120, 9, 3).peak).toBeGreaterThan(1.1);
    // Critical damping is 2·√k.
    expect(run(100, 20, 3).peak).toBeLessThanOrEqual(1 + 1e-9);
  });

  it("stays stable through a long frame, as when a tab comes back", () => {
    const s = spring(0);
    stepSpring(s, 1, 400, 30, 0.5);
    expect(Number.isFinite(s.value)).toBe(true);
    expect(s.value).toBeGreaterThan(0.9);
    expect(s.value).toBeLessThan(1.1);
  });
});
