import { spring, stepSpring } from "./spring";

type Point = { x: number; y: number };

/** The stretch eases off towards this length, so pulling far feels like pulling against jelly. */
const MAX_STRETCH = 0.5;
/** Pull the pointer further than this from where you grabbed and a piece comes off. */
export const SNAP_DISTANCE = 0.9;
const PIECE_RADIUS = 0.14;

/**
 * Grabbing and pulling the jelly: while held, the grabbed spot follows the pointer with a soft limit; on release it
 * springs back with an overshoot. Pull hard enough and a small piece snaps off, flies back and melts in.
 */
export class JellyDrag {
  private anchor: Point | undefined;
  private target: Point = { x: 0, y: 0 };
  private grabbedAt: Point = { x: 0, y: 0 };
  private readonly pull = { x: spring(0), y: spring(0) };
  private readonly piece = { x: spring(0), y: spring(0), z: spring(0), radius: spring(0) };
  private home: Point = { x: 0, y: 0 };

  get holding(): boolean {
    return this.anchor !== undefined;
  }

  grab(point: Point, home: Point): void {
    this.anchor = point;
    this.grabbedAt = point;
    this.home = home;
    this.target = { x: 0, y: 0 };
  }

  /** Follows the pointer. Returns true when this pull tore a piece off (the hold ends there). */
  move(point: Point): boolean {
    if (!this.anchor) return false;
    const dx = point.x - this.anchor.x;
    const dy = point.y - this.anchor.y;
    const length = Math.hypot(dx, dy);
    if (length > SNAP_DISTANCE) {
      this.tearOff(dx / length, dy / length);
      return true;
    }
    const ease = length === 0 ? 0 : (MAX_STRETCH * Math.tanh(length / MAX_STRETCH)) / length;
    this.target = { x: dx * ease, y: dy * ease };
    return false;
  }

  release(): void {
    this.anchor = undefined;
    this.target = { x: 0, y: 0 };
  }

  step(dt: number): void {
    // Held: the jelly follows the finger closely. Let go: a looser, bouncier spring gives the jiggle.
    const [k, c] = this.holding ? [320, 30] : [85, 5];
    stepSpring(this.pull.x, this.target.x, k, c, dt);
    stepSpring(this.pull.y, this.target.y, k, c, dt);
    if (this.piece.radius.value <= 0.002 && this.piece.radius.velocity <= 0) return;
    stepSpring(this.piece.x, this.home.x, 22, 6, dt);
    stepSpring(this.piece.y, this.home.y, 22, 6, dt);
    stepSpring(this.piece.z, 0.15, 22, 6, dt);
    // The piece keeps its size until it is back at the body, then melts in.
    const near = Math.hypot(this.piece.x.value - this.home.x, this.piece.y.value - this.home.y) < 0.45;
    stepSpring(this.piece.radius, near ? 0 : PIECE_RADIUS, 30, 9, dt);
  }

  values() {
    return {
      grabX: this.grabbedAt.x,
      grabY: this.grabbedAt.y,
      pullX: this.pull.x.value,
      pullY: this.pull.y.value,
      dropletX: this.piece.x.value,
      dropletY: this.piece.y.value,
      dropletZ: this.piece.z.value,
      dropletRadius: Math.max(0, this.piece.radius.value),
    };
  }

  private tearOff(directionX: number, directionY: number): void {
    const from = this.anchor ?? this.grabbedAt;
    const reach = MAX_STRETCH + 0.2;
    Object.assign(this.piece.x, { value: from.x + directionX * reach, velocity: directionX * 2.5 });
    Object.assign(this.piece.y, { value: from.y + directionY * reach, velocity: directionY * 2.5 });
    Object.assign(this.piece.z, { value: 0.3, velocity: 0 });
    Object.assign(this.piece.radius, { value: PIECE_RADIUS, velocity: 0 });
    // The body snaps back the other way: start its spring with a kick for a big jiggle.
    this.pull.x.velocity -= directionX * 3;
    this.pull.y.velocity -= directionY * 3;
    this.release();
  }
}
