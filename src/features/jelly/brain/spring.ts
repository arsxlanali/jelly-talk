/** A damped spring. Mutable on purpose: the brain steps a dozen of these every frame without allocating. */
export type Spring = { value: number; velocity: number };

export const spring = (value: number): Spring => ({ value, velocity: 0 });

/** Below ~4 ms per step the integration stays stable even for the stiff springs (eyes) on a slow frame. */
const MAX_STEP = 1 / 240;

/**
 * Moves `s` towards `target` with semi-implicit Euler, sub-stepped so a long frame (a tab coming back) cannot make
 * it explode. Under-damped springs overshoot and settle, which is what makes jelly read as jelly.
 */
export function stepSpring(s: Spring, target: number, stiffness: number, damping: number, dt: number): void {
  const steps = Math.max(1, Math.ceil(dt / MAX_STEP));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const acceleration = stiffness * (target - s.value) - damping * s.velocity;
    s.velocity += acceleration * h;
    s.value += s.velocity * h;
  }
}
