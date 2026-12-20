import type { CharacterLook } from "../look";
import type { Pose } from "../pose";
import { Ears, EARS_REST } from "./ears";
import { CallBehaviour, type CallBeat } from "./call-behaviour";
import { JellyDeform } from "./deform";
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
const BROWS: readonly [number, number] = [160, 14];
const BROW_REST: readonly [number, number, number] = [0, 0, 0];
const WAVE_SECONDS = 1.4;
/** Picking up and hanging up: how long the hello (or goodbye) face holds. */
const HELLO_SECONDS = 1.4;
/** How far the body turns towards what it looks at, in radians at full gaze. */
const MAX_TURN = 0.38;

const GIGGLE_SECONDS = 0.9;
const STARTLED_SECONDS = 1.3;
/** This many pokes within POKE_WINDOW seconds and the character gets startled instead of giggling. */
const POKES_TO_STARTLE = 4;
const POKE_WINDOW = 2;

type Point = { x: number; y: number };

/** What a touch did, so the page can answer it (a quip, a voice clip, or a line in the call). */
export type TouchReaction = "poke" | "hit" | "pester" | "stretch" | "tear" | "pinch";

/** A poke this strong (0–1, from how fast the pointer was moving) is a hit. */
const HIT_STRENGTH = 0.5;
const OUCH_SECONDS = 0.45;
const ANNOYED_SECONDS = 1.6;
/** The whole body slides with the drag, heavier than the grabbed spot, so it lags and wobbles. */
const SHIFT: readonly [number, number] = [70, 8];
const SHIFT_FOLLOW = 0.45;
/** How deep a held press sinks in before it is moved; once the finger drags this far, the dent becomes a pull. */
const PRESS_DEPTH = 0.45;
const PRESS_TO_PULL = 0.25;
/** A touch sends a ripple over the skin; past this age it has died out. */
const RIPPLE_SECONDS = 1.5;

/**
 * Turns what is happening (pointer, pokes, drags, mood, and both voices in a call) into a Pose every frame. Plain TypeScript with an
 * injectable random source, so behaviour is unit-tested without a browser (ADR 0007).
 */
export class JellyBrain {
  private time = 0;
  private mood: Mood = "neutral";
  private reaction: { name: Reaction; until: number; then?: Reaction } | undefined;
  private pinchScale: number | undefined;
  private pointer: Point | undefined;
  private glance: Point & { next: number } = { x: 0, y: 0, next: 0 };
  private voiceLevel = 0;
  private voiceTone = 0;
  private userLevel = 0;
  private inCall = false;
  private beat: CallBeat | undefined;
  private lonely = false;
  private readonly ears: Ears;
  private earPose = {
    earLeft: EARS_REST[0],
    earRight: EARS_REST[1],
    earTipLeft: EARS_REST[0] + EARS_REST[2],
    earTipRight: EARS_REST[1] + EARS_REST[2],
  };
  private readonly blinker: Blinker;
  private readonly saccades: Saccades;
  private readonly call: CallBehaviour;
  private calm = false;
  private pokeTimes: number[] = [];
  private dentAt: Point = { x: 0, y: 0 };
  private wobble = { amount: 0, phase: 0 };
  private readonly drag = new JellyDrag();
  private readonly deform: JellyDeform;
  private ripple = { x: 0, y: 0, age: RIPPLE_SECONDS, amount: 0 };
  private shiftVelocity = { x: 0, y: 0 };
  private readonly springs = {
    squash: spring(1),
    tilt: spring(0),
    lean: spring(0),
    yaw: spring(0),
    shiftX: spring(0),
    shiftY: spring(0),
    bounce: spring(0),
    dent: spring(0),
    eyeOpen: spring(1),
    lookX: spring(0),
    lookY: spring(0),
    happy: spring(0),
    smile: spring(0.35),
    mouth: spring(0),
    blush: spring(0.25),
    browRaise: spring(0),
    browSlant: spring(0),
    browSly: spring(0),
  } satisfies Record<string, Spring>;

  constructor(
    private readonly look: CharacterLook,
    private readonly random: () => number = Math.random,
  ) {
    this.blinker = new Blinker(look.personality.blinkEvery, random);
    this.saccades = new Saccades(random);
    this.call = new CallBehaviour(look.personality.energy, random);
    this.ears = new Ears(random);
    const { springiness, wobble } = look.personality;
    this.deform = new JellyDeform(springiness, wobble, { x: 0, y: look.floorY - look.hitArea.y });
    // Hello: the first thing a visitor sees is the character waving an ear at them.
    this.ears.wave(WAVE_SECONDS);
  }

  /** A new mood lands with a little bounce, so the face changing is noticed (happy hops, surprise jolts). */
  setMood(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    // Sadness sinks in instead of landing with a hop.
    if (this.calm || mood === "neutral" || mood === "sad") return;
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

  /** How bright the character's voice sounds (spectral centroid, Hz; 0 when silent): the shape of its lips. */
  setVoiceTone(hz: number): void {
    this.voiceTone = Math.max(0, hz);
  }

  /** Loudness (RMS) of the user's microphone in a call: the character listens, nods and knows when to think. */
  setUserLevel(level: number): void {
    this.userLevel = Math.min(1, Math.max(0, level));
  }

  /** In a call the character keeps eye contact and follows the turns instead of the pointer. */
  setInCall(inCall: boolean): void {
    if (inCall !== this.inCall) this.pickUp();
    this.inCall = inCall;
  }

  /** Picking up or hanging up, like a video call: a smile, a head tilt, a hop and an ear waving. */
  private pickUp(): void {
    this.react("hello", HELLO_SECONDS);
    if (this.calm) return;
    this.ears.wave(WAVE_SECONDS);
    this.springs.bounce.velocity += 0.9 * this.look.personality.energy;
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
    this.startRipple(point, 0.012);
    return true;
  }

  /** The pointer moved while holding: the grabbed spot stretches after it, and a hard pull tears a piece off. */
  pull(point: Point): TouchReaction | undefined {
    if (!this.drag.move(point)) return undefined;
    this.react("startled", STARTLED_SECONDS);
    if (this.calm) return "tear";
    this.wobble.amount = Math.max(this.wobble.amount, 0.06 * this.look.personality.wobble);
    this.springs.squash.velocity -= 1.5;
    this.deform.shiver(3, this.random);
    return "tear";
  }

  /** Pointer up after holding: the jelly springs back and giggles. Reports a stretch when it was really pulled. */
  release(): TouchReaction | undefined {
    if (!this.drag.holding) return undefined;
    const { pullX, pullY } = this.drag.values();
    this.drag.release();
    if (Math.hypot(pullX, pullY) < 0.05) return undefined;
    this.react("giggle", GIGGLE_SECONDS);
    if (!this.calm) this.wobble.amount = Math.max(this.wobble.amount, 0.03 * this.look.personality.wobble);
    return Math.hypot(pullX, pullY) > 0.15 ? "stretch" : undefined;
  }

  /**
   * Two fingers on the body: `scale` is their distance now over their distance at the start, `angle` the line
   * between them (radians, y up). Pinching in squashes the body along that line and it bulges across it; spreading
   * stretches it. `undefined` lets go, and it springs back past rest; reports a pinch when it was a real one.
   */
  pinch(scale: number | undefined, angle = 0): TouchReaction | undefined {
    const was = this.pinchScale;
    this.pinchScale = scale === undefined ? undefined : Math.min(1.3, Math.max(0.65, scale));
    this.deform.squeeze(this.pinchScale, angle);
    if (this.pinchScale !== undefined || was === undefined) return undefined;
    this.react("giggle", GIGGLE_SECONDS);
    if (!this.calm) this.deform.shiver(Math.abs(was - 1) * 4, this.random);
    return Math.abs(was - 1) > 0.1 ? "pinch" : undefined;
  }

  /**
   * A poke at a point in body units. `strength` (0–1) is how fast the pointer came in, `direction` where it was
   * going: a fast one is a hit that knocks the body away and gets an "ouch", then a glare. Undefined on a miss.
   */
  poke(point: Point, strength = 0, direction: Point = { x: 0, y: 0 }): TouchReaction | undefined {
    if (!this.touches(point)) return undefined;
    this.pokeTimes = [...this.pokeTimes.filter((t) => this.time - t < POKE_WINDOW), this.time];
    const hit = strength >= HIT_STRENGTH;
    const pester = !hit && this.pokeTimes.length >= POKES_TO_STARTLE;
    if (hit) this.react("ouch", OUCH_SECONDS, "annoyed");
    else this.react(pester ? "startled" : "giggle", pester ? STARTLED_SECONDS : GIGGLE_SECONDS);

    this.dentAt = point;
    this.springs.dent.velocity += this.calm ? 0.6 : 2.4 + 2.5 * strength;
    if (!this.calm) this.knock(point, strength, direction);
    this.startRipple(point, 0.02 + 0.025 * strength);
    return hit ? "hit" : pester ? "pester" : "poke";
  }

  /** A pop from outside, like changing into someone else: a squash, a tremble and flopping ears. */
  pop(amount = 1): void {
    if (this.calm) return;
    this.springs.squash.velocity -= 2.4 * amount;
    this.deform.shiver(1.5 * amount, this.random);
    this.ears.flop(0.6 * amount);
  }

  /**
   * The whole body is being carried (flying across the stage): it leans into the move and its edges lag behind.
   * `acceleration` in body units per second squared.
   */
  feelTravel(acceleration: Point, dt: number): void {
    if (this.calm) return;
    this.deform.jolt({ x: acceleration.x * 0.35, y: acceleration.y * 0.35 }, dt);
    this.springs.tilt.velocity -= Math.max(-6, Math.min(6, acceleration.x * 0.02)) * dt * 60;
  }

  /** Advances by `dt` seconds and returns the pose to draw. */
  step(dt: number): Pose {
    const delta = Math.min(dt, 0.1);
    this.time += delta;
    if (this.reaction && this.time >= this.reaction.until) this.endReaction();
    const beat = this.call.step(
      delta,
      this.inCall,
      { rms: this.voiceLevel, hz: this.voiceTone },
      this.userLevel,
    );
    this.beat = beat;
    const expression = expressions[this.expressionName(beat)];

    this.drag.step(delta);
    this.stepDeform(delta);
    if (!this.calm) {
      this.springs.lean.velocity += beat.nod;
      this.springs.squash.velocity += beat.stretch;
      this.springs.bounce.velocity += beat.hop;
    }
    if (beat.blink) this.blinker.request(this.time);
    this.reactToCall(beat);
    this.earPose = this.ears.step(expression.ears ?? EARS_REST, delta);
    this.stepBody(expression, delta);
    this.stepFace(expression, delta);
    return this.pose();
  }

  /** Being held beats a reaction, a reaction beats the call, and listening or thinking beat the mood. */
  private expressionName(beat: CallBeat): Mood | Reaction {
    if (this.pinchScale !== undefined) return this.pinchScale < 0.92 ? "squished" : "stretched";
    if (this.drag.holding) return "stretched";
    if (this.reaction) return this.reaction.name;
    if (beat.lonely) return "sad";
    if (beat.phase === "listening" || beat.phase === "thinking") return beat.phase;
    // With no mood in its words it talks with a lively face, not the resting one.
    if (beat.phase === "speaking" && this.mood === "neutral") return "talking";
    return this.mood;
  }

  private touches(point: Point): boolean {
    const { x, y, radiusX, radiusY } = this.look.hitArea;
    return ((point.x - x) / radiusX) ** 2 + ((point.y - y) / radiusY) ** 2 <= 1;
  }

  /** The body's response to a poke: squash, hop and tilt, and for a hit, a shove away from the blow. */
  private knock(point: Point, strength: number, direction: Point): void {
    const { hop, wobble } = this.look.personality;
    this.springs.squash.velocity -= (2.6 + 3 * strength) * hop;
    this.springs.bounce.velocity += (1.1 + 0.8 * strength) * hop;
    this.springs.tilt.velocity -= point.x * 1.8 + direction.x * 3 * strength;
    this.springs.shiftX.velocity += direction.x * 2.4 * strength;
    this.springs.shiftY.velocity += direction.y * 1.2 * strength;
    this.wobble.amount = Math.max(this.wobble.amount, (0.045 + 0.06 * strength) * wobble);
    this.ears.flop(0.4 + strength);
    // The spot pressed sinks towards the middle; a hit also throws the whole body the way it was going.
    const at = this.fromCentre(point);
    const push = 2.5 * strength;
    this.deform.knock(at, { x: direction.x * push - at.x * 0.8, y: direction.y * push - at.y * 0.8 }, wobble);
  }

  private fromCentre(point: Point): Point {
    return { x: point.x - this.look.hitArea.x, y: point.y - this.look.hitArea.y };
  }

  private startRipple(point: Point, amount: number): void {
    if (this.calm) return;
    this.ripple = { ...point, age: 0, amount };
  }

  /** The body's own stretch and bend: held after a dragging finger, jolted when the whole body is shoved. */
  private stepDeform(dt: number): void {
    const { grabX, grabY, pullX, pullY } = this.drag.values();
    const held = this.drag.holding && !this.calm;
    this.deform.hold(held ? this.fromCentre({ x: grabX, y: grabY }) : undefined, { x: pullX, y: pullY });
    const { shiftX, shiftY } = this.springs;
    if (!this.calm && dt > 0) {
      const acceleration = {
        x: (shiftX.velocity - this.shiftVelocity.x) / dt,
        y: (shiftY.velocity - this.shiftVelocity.y) / dt,
      };
      this.deform.jolt(acceleration, dt);
    }
    this.shiftVelocity = { x: shiftX.velocity, y: shiftY.velocity };
    this.deform.step(dt);
    this.ripple.age += dt;
  }

  /**
   * The body side of the call: a brow flash when the user starts a phrase, an ear twitch on stressed
   * words, a sigh as a long silence sets in, and a hopeful hop with raised brows when it nudges the user.
   */
  private reactToCall(beat: CallBeat): void {
    const sighing = beat.lonely && !this.lonely;
    this.lonely = beat.lonely;
    if (sighing) this.blinker.request(this.time);
    if (this.calm) return;
    if (beat.hop > 0) this.ears.twitch(beat.hop);
    if (beat.phase === "listening" && beat.nod > 0) this.springs.browRaise.velocity += 2.5;
    if (sighing) this.springs.squash.velocity -= 1.2;
    if (beat.nudge > 0) {
      this.springs.bounce.velocity += 0.9 * beat.nudge;
      this.springs.browRaise.velocity += 5 * beat.nudge;
      this.ears.wave(WAVE_SECONDS / 2);
    }
  }

  /** Plays a reaction; `then` follows it for ANNOYED_SECONDS (an "ouch" becomes a glare). */
  private react(name: Reaction, seconds: number, then?: Reaction): void {
    this.reaction = { name, until: this.time + seconds, then };
  }

  private endReaction(): void {
    const next = this.reaction?.then;
    this.reaction = next ? { name: next, until: this.time + ANNOYED_SECONDS } : undefined;
  }

  private stepBody(expression: Expression, dt: number): void {
    const { personality } = this.look;
    const [k, c] = BODY;
    const stiffness = k * personality.springiness;
    const breath = this.calm ? 0 : Math.sin((this.time * 2 * Math.PI) / personality.breathSeconds) * 0.018;
    const talking = this.calm ? 0 : (this.beat?.mouthOpen ?? 0) * 0.06;

    stepSpring(this.springs.squash, 1 + breath + talking, stiffness, c, dt);
    const { pullX: followX, pullY: followY } = this.drag.values();
    const held = this.drag.holding ? SHIFT_FOLLOW : 0;
    stepSpring(this.springs.shiftX, followX * held, SHIFT[0], SHIFT[1], dt);
    stepSpring(this.springs.shiftY, followY * held, SHIFT[0], SHIFT[1], dt);
    // Being pulled sideways tips the body towards the pull.
    const pulled = this.drag.values().pullX;
    const callTilt = this.calm ? 0 : (this.beat?.tilt ?? 0);
    stepSpring(this.springs.tilt, expression.tilt + callTilt - pulled * 0.35, stiffness * 0.5, c + 3, dt);
    stepSpring(this.springs.lean, expression.lean, stiffness * 0.5, c + 3, dt);
    stepSpring(this.springs.bounce, 0, stiffness * 0.7, c, dt);
    stepSpring(this.springs.dent, this.pressDepth(), DENT[0], DENT[1], dt);
    this.wobble.amount *= Math.exp(-dt * 2.6);
    this.wobble.phase += dt * 15;
  }

  /** A held, unmoved press stays sunk in; as the finger drags away the dent gives way to the pull. */
  private pressDepth(): number {
    if (!this.drag.holding || this.calm) return 0;
    const { pullX, pullY } = this.drag.values();
    return PRESS_DEPTH * Math.max(0, 1 - Math.hypot(pullX, pullY) / PRESS_TO_PULL);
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
    const [raise, slant, sly = 0] = expression.brow ?? BROW_REST;
    stepSpring(this.springs.browRaise, raise + (this.beat?.eyeBoost ?? 0), BROWS[0], BROWS[1], dt);
    stepSpring(this.springs.browSlant, slant, BROWS[0], BROWS[1], dt);
    stepSpring(this.springs.browSly, sly, BROWS[0], BROWS[1], dt);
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
      shiftX: s.shiftX.value,
      shiftY: s.shiftY.value,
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
      mouthShape: this.beat?.mouthShape ?? 0,
      smile: s.smile.value,
      blush: Math.max(0, s.blush.value),
      browRaise: s.browRaise.value,
      browSlant: s.browSlant.value,
      browSly: s.browSly.value,
      ...this.earPose,
      deform: this.deform.values(),
      rippleX: this.ripple.x,
      rippleY: this.ripple.y,
      rippleAge: this.ripple.age,
      rippleAmount: this.ripple.age < RIPPLE_SECONDS ? this.ripple.amount : 0,
    };
  }
}
