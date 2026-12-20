import { spring, stepSpring, type Spring } from "./spring";

/**
 * Ear pose at rest: [left base, right base, tip bend], radians out from straight up. Lop-eared: out to the sides,
 * tips hanging over. Engineer feedback: upright ears read as horns.
 */
export const EARS_REST: readonly [number, number, number] = [0.85, 0.85, 1.8];

/** The base is muscle: quick and firm. The tip is floppy: slow and bouncy, so it keeps swinging after a move. */
const BASE: readonly [number, number] = [110, 10];
const TIP: readonly [number, number] = [38, 2.6];
const WAVE_SWING = 0.4;
/** Radians per second of a wave's back and forth. */
const WAVE_SPEED = 10;

type Ear = { base: Spring; tip: Spring };

const ear = (): Ear => ({ base: spring(EARS_REST[0]), tip: spring(EARS_REST[0] + EARS_REST[2]) });

/**
 * Two floppy ears. The base of each follows the mood (perked to listen, pinned back when cross, drooping when sad).
 * The tip is a separate, looser spring on its absolute angle, so it trails the base, overshoots and flops on its
 * own: secondary motion for free. Hits, hops and talking add kicks on top.
 */
export class Ears {
  private readonly left = ear();
  private readonly right = ear();
  private time = 0;
  private waveUntil = 0;

  constructor(private readonly random: () => number) {}

  /** Waves the right ear for a while: hello, or a call starting. */
  wave(seconds: number): void {
    this.waveUntil = Math.max(this.waveUntil, this.time + seconds);
  }

  /** Both tips thrown about: a hop, a hit, a squash. `amount` around 1 is a big flop. */
  flop(amount: number): void {
    this.left.tip.velocity += 7 * amount;
    this.right.tip.velocity += 7 * amount;
  }

  /** One ear, either one, twitches up for a moment: a talking gesture, or a flick when it is touched. */
  twitch(amount: number): void {
    const twitching = this.random() < 0.5 ? this.left : this.right;
    twitching.base.velocity -= 5 * amount;
  }

  step(target: readonly [number, number, number], dt: number) {
    this.time += dt;
    const [leftBase, rightBase, bend] = target;
    const waving = this.time < this.waveUntil;
    const right = waving ? 0.45 + Math.sin(this.time * WAVE_SPEED) * WAVE_SWING : rightBase;
    this.move(this.left, leftBase, bend, dt);
    this.move(this.right, right, bend, dt);
    return {
      earLeft: this.left.base.value,
      earRight: this.right.base.value,
      earTipLeft: this.left.tip.value,
      earTipRight: this.right.tip.value,
    };
  }

  private move(which: Ear, base: number, bend: number, dt: number): void {
    stepSpring(which.base, base, BASE[0], BASE[1], dt);
    stepSpring(which.tip, which.base.value + bend, TIP[0], TIP[1], dt);
  }
}
