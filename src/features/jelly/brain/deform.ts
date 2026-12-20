import { spring, stepSpring, type Spring } from "./spring";

type Point = { x: number; y: number };
type Axis = "x" | "y";

/** What the renderer needs: the inverse of the body's stretch, its bend, its depth scale and a safe-step factor. */
export type Deformation = {
  /** Inverse of the 2×2 stretch/shear matrix, row-major [a, b, c, d]. */
  inverse: readonly [number, number, number, number];
  /** Bend: how x, then y, moves with x², y² and xy. */
  bend: readonly [number, number, number, number, number, number];
  /** Depth scale that keeps the volume: 1 / det(stretch). */
  depth: number;
  /** How much the deformation can shorten distances (≤ 1); the march multiplies by it so it never oversteps. */
  tight: number;
};

/** One entry of the stretch matrix: which axis it moves, and which axis of the point it leans on. */
type StretchSpring = Spring & { out: Axis; lever: Axis };
/** One bend weight: which axis it moves, and which term of the point (x², y² or xy) drives it. */
type BendSpring = Spring & { out: Axis; term: 0 | 1 | 2 };

const MAX_STRETCH = 0.6;
const MAX_BEND = 0.24;
/** Body points further out than this count as this far, so the bend stays tame at the ear tips. */
export const DEFORM_REACH = 0.9;

const terms = (p: Point): readonly [number, number, number] => [p.x * p.x, p.y * p.y, p.x * p.y];
const termOf = (p: Point, term: 0 | 1 | 2) => terms(p)[term];
/** Squares sit above zero, so they are centred to push the middle and the rim opposite ways. */
const centred = (p: Point, term: 0 | 1 | 2) => termOf(p, term) - (term === 2 ? 0 : 0.2);

/** A value pinned back inside ±limit, bouncing off softly instead of sticking there. */
function bounceInside(s: Spring, limit: number): void {
  if (Math.abs(s.value) <= limit) return;
  s.value = Math.sign(s.value) * limit;
  s.velocity *= -0.25;
}

/**
 * The jelly's wobble as a whole body, not a painted-on wiggle: four springs for stretch and shear, six for bend,
 * ringing back to rest with little damping. A knock at a point pushes them through that point's lever, a held pull
 * drags the body after the finger, and a pinch squashes it along the fingers while it bulges across them. Whatever
 * shrinks in x and y comes back in depth, so the jelly keeps its volume.
 */
export class JellyDeform {
  private readonly stretch: StretchSpring[] = (
    [
      ["x", "x"],
      ["x", "y"],
      ["y", "x"],
      ["y", "y"],
    ] as const
  ).map(([out, lever]) => ({ ...spring(0), out, lever }));
  private readonly bend: BendSpring[] = (["x", "y"] as const).flatMap((out) =>
    ([0, 1, 2] as const).map((term) => ({ ...spring(0), out, term })),
  );
  /** The stretch it springs back to: zero, or the shape of a squeeze while two fingers hold it. */
  private rest: readonly [number, number, number, number] = [0, 0, 0, 0];
  private held: { at: Point; by: Point } | undefined;

  /**
   * `firmness` (~0.5–1.5) sets how fast it rings, `wobble` (~0.5–1.5) how long. `base` is where the stretch is
   * anchored, from the body centre: a jelly sitting on the floor stretches up from its feet, not out from its middle.
   */
  constructor(
    private readonly firmness = 1,
    private readonly wobble = 1,
    private readonly base: Point = { x: 0, y: 0 },
  ) {}

  /** A push at a point (relative to the body centre) with a velocity: the body rings from there. */
  knock(at: Point, velocity: Point, size = 1): void {
    const lever = this.fromBase(at);
    for (const s of this.stretch) s.velocity += velocity[s.out] * lever[s.lever] * 1.5 * size;
    for (const s of this.bend) s.velocity += velocity[s.out] * 1.3 * size * centred(at, s.term);
  }

  /** The whole body was shoved with this acceleration: its top and bottom lag behind and bend away. */
  jolt(acceleration: Point, dt: number): void {
    const limit = (v: number) => Math.max(-60, Math.min(60, v)) * 0.9 * dt;
    for (const s of this.bend) {
      // x moved by y² (top and bottom trail a sideways shove); y moved by x² (the sides trail a vertical one).
      if (s.out === "x" && s.term === 1) s.velocity -= limit(acceleration.x);
      if (s.out === "y" && s.term === 0) s.velocity -= limit(acceleration.y);
    }
  }

  /** A quick tremble all over, for tearing and for letting go of a squeeze. */
  shiver(amount: number, random: () => number): void {
    for (const s of this.stretch) s.velocity += (random() - 0.5) * amount;
    for (const s of this.bend) s.velocity += (random() - 0.5) * amount * 0.8;
  }

  /** Held at `at` (relative to the body centre) and pulled `by`; undefined lets go. */
  hold(at: Point | undefined, by: Point = { x: 0, y: 0 }): void {
    this.held = at ? { at, by } : undefined;
  }

  /**
   * Two fingers: squeezed to `scale` (below 1 squashes, above stretches) along `angle` in radians, bulging across
   * it. Undefined lets go, and the body springs back past rest.
   */
  squeeze(scale: number | undefined, angle = 0): void {
    if (scale === undefined) {
      this.rest = [0, 0, 0, 0];
      return;
    }
    const across = scale ** -0.5;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const shear = c * s * (scale - across);
    // R · diag(scale, across) · Rᵀ − I
    this.rest = [c * c * scale + s * s * across - 1, shear, shear, s * s * scale + c * c * across - 1];
  }

  step(dt: number): void {
    const w = (2 + 2.2 * this.firmness) * 2 * Math.PI;
    const zeta = (0.15 + 0.08 * this.firmness) / Math.max(this.wobble, 0.3);
    // Held or squeezed, it follows the hand closely; let go, it rings.
    const holding = this.held !== undefined || this.rest.some((v) => v !== 0);
    this.pull(w, dt);
    this.stretch.forEach((s, i) => {
      stepSpring(s, this.rest[i] ?? 0, w * w, 2 * zeta * w * (holding ? 4 : 1), dt);
      bounceInside(s, MAX_STRETCH);
    });
    const wq = w * 1.5;
    for (const s of this.bend) {
      stepSpring(s, 0, wq * wq, 2 * zeta * 1.3 * wq * (holding ? 3 : 1), dt);
      bounceInside(s, MAX_BEND);
    }
  }

  /** The held spot is dragged after the finger: a force on the stretch through that spot's lever. */
  private pull(w: number, dt: number): void {
    if (!this.held) return;
    const { at, by } = this.held;
    const lever = this.fromBase(at);
    const length = Math.hypot(by.x, by.y);
    const cap = length > 1.1 ? 1.1 / length : 1;
    for (const s of this.stretch) s.velocity += by[s.out] * cap * lever[s.lever] * w * w * 0.5 * dt;
  }

  private fromBase(at: Point): Point {
    return { x: at.x - this.base.x, y: at.y - this.base.y };
  }

  values(): Deformation {
    const [xx, xy, yx, yy] = this.stretch.map((s) => s.value);
    const [a, b, c, d] = [1 + (xx ?? 0), xy ?? 0, yx ?? 0, 1 + (yy ?? 0)];
    const det = Math.max(a * d - b * c, 0.3);
    const inverse = [d / det, -b / det, -c / det, a / det] as const;
    // How much the inverse can lengthen a step: its largest singular value (2×2 closed form).
    const sum = inverse.reduce((total, v) => total + v * v, 0);
    const largest = Math.sqrt((sum + Math.sqrt(Math.max(sum * sum - 4 / (det * det), 0))) / 2);
    const [bx2, by2, bxy, cx2, cy2, cxy] = this.bend.map((s) => s.value);
    const bend = [bx2 ?? 0, by2 ?? 0, bxy ?? 0, cx2 ?? 0, cy2 ?? 0, cxy ?? 0] as const;
    return {
      inverse,
      bend,
      depth: 1 / det,
      tight: Math.min(1, 1 / largest, det) * Math.max(0.45, 1 - 0.9 * Math.hypot(...bend)),
    };
  }
}
