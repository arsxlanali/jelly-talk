import { spring, stepSpring } from "./spring";

/** Arm angles at rest, in radians from hanging straight down: out from the sides, like a shrug half-done. */
export const ARMS_REST: readonly [number, number] = [0.9, 0.9];

/** Looser than the body, so the arms overshoot and flop like jelly. */
const ARM: readonly [number, number] = [90, 6];
const WAVE_ANGLE = 1.95;
const WAVE_SWING = 0.55;
/** Radians per second of the wave's back and forth. */
const WAVE_SPEED = 11;

/**
 * The two little arms. They follow the expression's pose, and on top of it wave hello, flail when hit and gesture
 * on stressed words while talking. Gestures are velocity kicks, so they add to whatever the arms are doing.
 */
export class Arms {
  private readonly left = spring(ARMS_REST[0]);
  private readonly right = spring(ARMS_REST[1]);
  private time = 0;
  private waveUntil = 0;

  constructor(private readonly random: () => number) {}

  /** Waves the right arm for a while: hello, or a call starting. */
  wave(seconds: number): void {
    this.waveUntil = Math.max(this.waveUntil, this.time + seconds);
  }

  /** Both arms thrown up: a hit, a fright. `amount` around 1 is a big flail. */
  flail(amount: number): void {
    this.left.velocity += 9 * amount;
    this.right.velocity += 9 * amount;
  }

  /** One arm, either one, lifts for a moment: a talking gesture on a stressed word. */
  gesture(amount: number): void {
    const arm = this.random() < 0.5 ? this.left : this.right;
    arm.velocity += 6 * amount;
  }

  step(target: readonly [number, number], dt: number): { armLeft: number; armRight: number } {
    this.time += dt;
    const waving = this.time < this.waveUntil;
    const right = waving ? WAVE_ANGLE + Math.sin(this.time * WAVE_SPEED) * WAVE_SWING : target[1];
    stepSpring(this.left, target[0], ARM[0], ARM[1], dt);
    stepSpring(this.right, right, waving ? ARM[0] * 2 : ARM[0], ARM[1], dt);
    // Arms can swing up and overshoot, but never fold into the body past straight down.
    return { armLeft: Math.max(0, this.left.value), armRight: Math.max(0, this.right.value) };
  }
}
