import type { CharacterLook } from "../look";
import type { Pose } from "../pose";
import { CallBehaviour, type CallBeat } from "./call-behaviour";
import { JellyDrag } from "./drag";
import { expressions, type Expression, type Mood, type Reaction } from "./expressions";
import { Blinker, Saccades } from "./eyes";
import { spring, stepSpring, type Spring } from "./spring";

/** Spring settings: [stiffness, damping]. Under-damped body springs give the jelly its overshoot. */
const BODY: readonly [number, number] = [130, 7];
const DENT: readonly [number, number] = [70, 6];
const FACE: readonly [number, number] = [140, 18];
const EYES: readonly [number, number] = [420, 32];
const GAZE: readonly [number, number] = [60, 12];
const TURN: readonly [number, number] = [45, 9];
/** How far the body turns towards what it looks at, in radians at full gaze. */
const MAX_TURN = 0.38;

const GIGGLE_SECONDS = 0.9;
const STARTLED_SECONDS = 1.3;
/** This many pokes within POKE_WINDOW seconds and the character gets startled instead of giggling. */
const POKES_TO_STARTLE = 4;
const POKE_WINDOW = 2;

type Point = { x: number; y: number };

/**
 * Turns what is happening (pointer, pokes, drags, mood, and both voices in a call) into a Pose every frame. Plain TypeScript with an
 * injectable random source, so behaviour is unit-tested without a browser (ADR 0007).
 */
export class JellyBrain {
  private time = 0;
  private mood: Mood = "neutral";
  private reaction: { name: Reaction; until: number } | undefined;
  private pointer: Point | undefined;
  private glance: Point & { next: number } = { x: 0, y: 0, next: 0 };
  private voiceLevel = 0;
  private userLevel = 0;
  private inCall = false;
  private beat: CallBeat | undefined;
  private readonly blinker: Blinker;
  private readonly saccades: Saccades;
  private readonly call: CallBehaviour;
  private calm = false;
  private pokeTimes: number[] = [];
  private dentAt: Point = { x: 0, y: 0 };
  private wobble = { amount: 0, phase: 0 };
  private readonly drag = new JellyDrag();
  private readonly springs = {
    squash: spring(1),
    tilt: spring(0),
    lean: spring(0),
    yaw: spring(0),
    bounce: spring(0),
    dent: spring(0),
    eyeOpen: spring(1),
    lookX: spring(0),
    lookY: spring(0),
    happy: spring(0),
    smile: spring(0.35),
    mouth: spring(0),
    blush: spring(0.25),
  } satisfies Record<string, Spring>;

  constructor(
    private readonly look: CharacterLook,
    private readonly random: () => number = Math.random,
  ) {
    this.blinker = new Blinker(look.personality.blinkEvery, random);
    this.saccades = new Saccades(random);
    this.call = new CallBehaviour(look.personality.energy, random);
  }

  /** A new mood lands with a little bounce, so the face changing is noticed (happy hops, surprise jolts). */
  setMood(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    if (this.calm || mood === "neutral") return;
    const energy = this.look.personality.energy;
    this.springs.bounce.velocity += (mood === "surprised" ? 0.5 : 0.8) * energy;
    this.springs.squash.velocity -= 1.4 * energy;
    this.blinker.request(this.time);
  }

  /** Pointer in body units, or undefined when it leaves the page. The eyes follow it. */
  setPointer(point: Point | undefined): void {
    this.pointer = point;
  }

  /** Loudness (RMS) of the character's own voice as it plays: drives the mouth and the rhythm of its body. */
  setVoiceLevel(level: number): void {
    this.voiceLevel = Math.min(1, Math.max(0, level));
  }

  /** Loudness (RMS) of the user's microphone in a call: the character listens, nods and knows when to think. */
  setUserLevel(level: number): void {
    this.userLevel = Math.min(1, Math.max(0, level));
  }

  /** In a call the character keeps eye contact and follows the turns instead of the pointer. */
  setInCall(inCall: boolean): void {
    this.inCall = inCall;
  }

  /** Reduced motion: keep blinking and expressions, drop breathing, wobble, hops and squash. */
  setCalm(calm: boolean): void {
    this.calm = calm;
  }

  /** Grabs the jelly at a point in body units (pointer down). Returns false when it misses the body. */
  grab(point: Point): boolean {
    if (!this.touches(point)) return false;
    const { x, y } = this.look.hitArea;
    this.drag.grab(point, { x, y });
    return true;
  }

  /** The pointer moved while holding: the grabbed spot stretches after it, and a hard pull tears a piece off. */
  pull(point: Point): void {
    if (!this.drag.move(point)) return;
    this.react("startled", STARTLED_SECONDS);
    if (this.calm) return;
    this.wobble.amount = Math.max(this.wobble.amount, 0.06 * this.look.personality.wobble);
    this.springs.squash.velocity -= 1.5;
  }

  /** Pointer up after holding: the jelly springs back and giggles. */
  release(): void {
    if (!this.drag.holding) return;
    const { pullX, pullY } = this.drag.values();
    this.drag.release();
    if (Math.hypot(pullX, pullY) < 0.05) return;
    this.react("giggle", GIGGLE_SECONDS);
    if (!this.calm) this.wobble.amount = Math.max(this.wobble.amount, 0.03 * this.look.personality.wobble);
  }

  /** A poke at a point in body units. Returns false (and does nothing) when it misses the body. */
  poke(point: Point): boolean {
    if (!this.touches(point)) return false;

    this.pokeTimes = [...this.pokeTimes.filter((t) => this.time - t < POKE_WINDOW), this.time];
    const startled = this.pokeTimes.length >= POKES_TO_STARTLE;
    this.react(startled ? "startled" : "giggle", startled ? STARTLED_SECONDS : GIGGLE_SECONDS);

    this.dentAt = point;
    this.springs.dent.velocity += this.calm ? 0.6 : 2.4;
    if (this.calm) return true;
    const { hop, wobble } = this.look.personality;
    this.springs.squash.velocity -= 2.6 * hop;
    this.springs.bounce.velocity += 1.1 * hop;
    this.springs.tilt.velocity -= point.x * 1.8;
    this.wobble.amount = Math.max(this.wobble.amount, 0.045 * wobble);
    return true;
  }

  /** Advances by `dt` seconds and returns the pose to draw. */
  step(dt: number): Pose {
    const delta = Math.min(dt, 0.1);
    this.time += delta;
    if (this.reaction && this.time >= this.reaction.until) this.reaction = undefined;
    const beat = this.call.step(delta, this.inCall, this.voiceLevel, this.userLevel);
    this.beat = beat;
    const expression = expressions[this.expressionName(beat)];

    this.drag.step(delta);
    if (!this.calm) {
      this.springs.lean.velocity += beat.nod;
      this.springs.squash.velocity += beat.stretch;
      this.springs.bounce.velocity += beat.hop;
    }
    if (beat.blink) this.blinker.request(this.time);
    this.stepBody(expression, delta);
    this.stepFace(expression, delta);
    return this.pose();
  }

  /** Being held beats a reaction, a reaction beats the call, and listening or thinking beat the mood. */
  private expressionName(beat: CallBeat): Mood | Reaction {
    if (this.drag.holding) return "stretched";
    if (this.reaction) return this.reaction.name;
    if (beat.phase === "listening" || beat.phase === "thinking") return beat.phase;
    return this.mood;
  }

  private touches(point: Point): boolean {
    const { x, y, radiusX, radiusY } = this.look.hitArea;
    return ((point.x - x) / radiusX) ** 2 + ((point.y - y) / radiusY) ** 2 <= 1;
  }

  private react(name: Reaction, seconds: number): void {
    this.reaction = { name, until: this.time + seconds };
  }

  private stepBody(expression: Expression, dt: number): void {
    const { personality } = this.look;
    const [k, c] = BODY;
    const stiffness = k * personality.springiness;
    const breath = this.calm ? 0 : Math.sin((this.time * 2 * Math.PI) / personality.breathSeconds) * 0.018;
    const talking = this.calm ? 0 : (this.beat?.mouthOpen ?? 0) * 0.06;

    stepSpring(this.springs.squash, 1 + breath + talking, stiffness, c, dt);
    // Being pulled sideways tips the body towards the pull.
    const pulled = this.drag.values().pullX;
    stepSpring(this.springs.tilt, expression.tilt - pulled * 0.35, stiffness * 0.5, c + 3, dt);
    stepSpring(this.springs.lean, expression.lean, stiffness * 0.5, c + 3, dt);
    stepSpring(this.springs.bounce, 0, stiffness * 0.7, c, dt);
    stepSpring(this.springs.dent, 0, DENT[0], DENT[1], dt);
    this.wobble.amount *= Math.exp(-dt * 2.6);
    this.wobble.phase += dt * 15;
  }

  private stepFace(expression: Expression, dt: number): void {
    const [k, c] = FACE;
    const gaze = this.gaze(expression);
    stepSpring(this.springs.eyeOpen, this.eyeTarget(expression), EYES[0], EYES[1], dt);
    stepSpring(this.springs.lookX, gaze.x, GAZE[0], GAZE[1], dt);
    stepSpring(this.springs.lookY, gaze.y, GAZE[0], GAZE[1], dt);
    // The whole body turns a little towards what the eyes follow: the cue that it is 3D, not a sticker.
    stepSpring(this.springs.yaw, gaze.x * MAX_TURN, TURN[0], TURN[1], dt);
    stepSpring(this.springs.happy, expression.happy, k, c, dt);
    stepSpring(this.springs.smile, expression.smile, k, c, dt);
    stepSpring(this.springs.blush, expression.blush, k * 0.5, c, dt);
    // The expression's own mouth; the voice is added in pose(), already smoothed by the speech envelope.
    stepSpring(this.springs.mouth, expression.mouthOpen, k * 3, c * 1.5, dt);
  }

  private eyeTarget(expression: Expression): number {
    if (this.blinker.closed(this.time)) return 0;
    return expression.eyeOpen + (this.beat?.eyeBoost ?? 0);
  }

  /** Where the eyes aim, plus tiny jumps so they never look frozen. */
  private gaze(expression: Expression): Point {
    const aim = this.aim(expression);
    const jitter = this.saccades.step(this.time);
    return { x: aim.x + jitter.x, y: aim.y + jitter.y };
  }

  /** Fixed gaze from the expression, else the call, else the pointer, else an idle glance every few seconds. */
  private aim(expression: Expression): Point {
    if (expression.gaze) return { x: expression.gaze[0], y: expression.gaze[1] };
    if (this.beat?.gaze) return this.beat.gaze;
    if (this.pointer) {
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      return { x: clamp(this.pointer.x / 1.4), y: clamp((this.pointer.y - this.look.face.eyeY) / 1.4) };
    }
    if (this.time >= this.glance.next) {
      this.glance = {
        x: this.random() * 0.8 - 0.4,
        y: this.random() * 0.5 - 0.25,
        next: this.time + this.between([1.5, 4]),
      };
    }
    return this.glance;
  }

  private between([min, max]: readonly [number, number]): number {
    return min + this.random() * (max - min);
  }

  private pose(): Pose {
    const s = this.springs;
    const squashY = s.squash.value;
    return {
      squashX: 1 + (1 - squashY) * 0.7, // roughly keeps the volume: shorter means wider
      squashY,
      tilt: s.tilt.value,
      lean: s.lean.value,
      yaw: s.yaw.value,
      bounce: Math.max(0, s.bounce.value),
      wobbleAmount: this.wobble.amount,
      wobblePhase: this.wobble.phase,
      dentX: this.dentAt.x,
      dentY: this.dentAt.y,
      dentRadius: 0.26,
      dentDepth: Math.max(0, s.dent.value) * 0.55,
      ...this.drag.values(),
      eyeOpen: Math.max(0, s.eyeOpen.value),
      lookX: s.lookX.value,
      lookY: s.lookY.value,
      happy: Math.min(1, Math.max(0, s.happy.value)),
      mouthOpen: Math.max(0, s.mouth.value, (this.beat?.mouthOpen ?? 0) * 0.95),
      smile: s.smile.value,
      blush: Math.max(0, s.blush.value),
    };
  }
}
