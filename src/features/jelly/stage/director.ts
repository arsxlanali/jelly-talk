import type { CastId } from "@/features/characters/cast";
import type { Mood } from "../brain/expressions";
import { JellyBrain } from "../brain/jelly-brain";
import { spring, stepSpring, type Spring } from "../brain/spring";
import type { CharacterLook } from "../look";
import type { Pose } from "../pose";
import type { BodyFrame, SceneFrame, WallFrame, WordPlace } from "../render/renderer";
import { WALL_Z } from "../render/shader";

type Point = { x: number; y: number };

/** Where a beat puts the cast: x and y from −1 to 1 across the screen, size as a share of the screen's height. */
export type StagePlace = { x: number; y: number; size: number };

/** One stop of the story: who is on stage, the wall's colour and word, and where they stand on wide and narrow screens. */
export type Beat = {
  id: string;
  /** One character, or several: the first one splits into the rest and they stand in a row. */
  cast: readonly CastId[];
  world: CastId;
  word: string;
  wide: StagePlace;
  narrow: StagePlace;
  mood?: Mood;
};

/** The stage's camera: half the view height at the bodies' plane, and its distance. Far, so edges barely distort. */
export const STAGE_LENS = { halfHeight: 3, camera: 10 } as const;
/** A character at size 1 is about this tall, in world units. */
const BODY_HEIGHT = 1.9;
const MORPH_SECONDS = 0.7;
const TRAVEL: readonly [number, number] = [28, 7];
const GROW: readonly [number, number] = [40, 9];
/** Wall units per world unit at the bodies' plane: the wall is further away, so it is seen bigger. */
const WALL_SCALE = (STAGE_LENS.camera + WALL_Z) / STAGE_LENS.camera;

type Actor = {
  from: CastId;
  to: CastId;
  morph: number;
  x: Spring;
  y: Spring;
  size: Spring;
  /** Off to melt back into the lead. */
  leaving: boolean;
};

/** The wall: the beat it shows, the one flooding in over it (radius above 0) and where that flood started. */
type Flood = {
  from: Beat;
  to: Beat;
  at: Point;
  radius: number;
};

/** How long the goo takes to let go once the cast stands still. */
const STIR_SETTLE_SECONDS = 0.8;

const ease = (t: number) => t * t * (3 - 2 * t);

/** The loose drops: how far out each orbits (in body heights), how fast (radians a second) and how tilted. */
const DROPS = [
  { far: 1.25, pace: 0.21, tilt: 0.5 },
  { far: 1.45, pace: -0.15, tilt: -0.8 },
  { far: 1.2, pace: 0.18, tilt: 0.15 },
  { far: 1.6, pace: 0.12, tilt: 0.9 },
  { far: 1.35, pace: -0.25, tilt: -0.3 },
] as const;

/**
 * Runs the landing's stage: one jelly that travels, changes into other characters, splits into the cast and melts
 * back, in front of a wall whose colour floods in from behind it. Plain TypeScript with no DOM, so the
 * choreography is unit-tested; the stage component feeds it the beat, the screen and the pointer.
 */
export class StageDirector {
  private readonly brains: Record<CastId, JellyBrain>;
  private readonly order: readonly CastId[];
  private actors: Actor[] = [];
  private beat: Beat | undefined;
  private flood: Flood | undefined;
  private aspect = 16 / 9;
  private wide = true;
  private calm = false;
  private time = 0;
  /** 1 while bodies split, travel or melt back (they stay stringy, joined by goo), easing to 0 once they stand still. */
  private stir = 0;

  constructor(
    private readonly looks: Record<CastId, CharacterLook>,
    private readonly walls: Record<CastId, string>,
    random: () => number = Math.random,
  ) {
    this.order = ["pip", "sterling", "bloop", "miso"];
    this.brains = {
      pip: new JellyBrain(looks.pip, random),
      sterling: new JellyBrain(looks.sterling, random),
      bloop: new JellyBrain(looks.bloop, random),
      miso: new JellyBrain(looks.miso, random),
    };
  }

  /** The characters in the order the renderer knows their looks. */
  get lookOrder(): readonly CastId[] {
    return this.order;
  }

  setViewport(aspect: number, wide: boolean): void {
    this.aspect = aspect;
    this.wide = wide;
  }

  /** Reduced motion: no travel, no flood, no morph in between; the characters keep blinking and changing face. */
  setCalm(calm: boolean): void {
    this.calm = calm;
    for (const brain of Object.values(this.brains)) brain.setCalm(calm);
  }

  setBeat(beat: Beat): void {
    if (beat.id === this.beat?.id) return;
    this.beat = beat;
    const lead = this.actors[0];
    if (!lead) {
      this.start(beat);
      return;
    }
    this.changeLead(lead, beat.cast[0] ?? lead.to);
    this.recast(beat.cast.slice(1));
    this.startFlood(beat);
    for (const id of beat.cast) this.brains[id].setMood(beat.mood ?? "neutral");
  }

  /** Where the pointer is (world units at the bodies' plane): every character on stage watches it. */
  setPointer(point: Point | undefined): void {
    for (const actor of this.actors) {
      this.brains[actor.to].setPointer(point && this.toLocal(actor, point));
    }
  }

  /** The character under a point, its brain and the point in its own body units (for pokes, drags and pinches). */
  touchAt(point: Point): { id: CastId; brain: JellyBrain; local: Point; size: number } | undefined {
    for (const actor of this.actors) {
      if (actor.leaving) continue;
      const local = this.toLocal(actor, point);
      const { x, y, radiusX, radiusY } = this.looks[actor.to].hitArea;
      if (((local.x - x) / radiusX) ** 2 + ((local.y - y) / radiusY) ** 2 <= 1) {
        return { id: actor.to, brain: this.brains[actor.to], local, size: actor.size.value };
      }
    }
    return undefined;
  }

  /** A point in a given character's body units, to keep following the one being dragged. */
  localOf(id: CastId, point: Point): Point | undefined {
    const actor = this.actors.find((candidate) => candidate.to === id && !candidate.leaving);
    return actor && this.toLocal(actor, point);
  }

  /** Each character on stage (not melting away): where it is and how big, for labels and bubbles on the page. */
  placements(): { id: CastId; x: number; y: number; size: number }[] {
    return this.actors
      .filter((actor) => !actor.leaving)
      .map((actor) => ({ id: actor.to, x: actor.x.value, y: actor.y.value, size: actor.size.value }));
  }

  private toLocal(actor: Actor, point: Point): Point {
    const size = Math.max(actor.size.value, 1e-3);
    return { x: (point.x - actor.x.value) / size, y: (point.y - this.bob(actor) - actor.y.value) / size };
  }

  step(dt: number): SceneFrame {
    const delta = Math.min(dt, 0.1);
    this.time += delta;
    const poses = this.stepBrains(delta);
    this.moveActors(delta);
    this.stepFlood(delta);
    this.stepStir(delta);
    const lead = this.actors[0];
    return {
      bodies: this.actors.map((actor) => this.bodyOf(actor, poses)),
      goo: lead ? lead.size.value * (0.06 + 0.29 * this.stir) : 0,
      drops: lead && !this.calm ? this.drops(lead) : [],
      wall: this.wall(),
      time: this.time,
    };
  }

  private start(beat: Beat): void {
    const lead = beat.cast[0] ?? "pip";
    const place = this.slots(beat)[0] ?? { x: 0, y: 0, size: 1 };
    this.actors = [this.actor(lead, lead, place)];
    for (const id of beat.cast) this.brains[id].setMood(beat.mood ?? "neutral");
    this.flood = { from: beat, to: beat, at: { x: 0, y: 0 }, radius: 0 };
    this.recast(beat.cast.slice(1));
  }

  private actor(from: CastId, to: CastId, place: { x: number; y: number; size: number }): Actor {
    return {
      from,
      to,
      morph: from === to ? 1 : 0,
      x: spring(place.x),
      y: spring(place.y),
      size: spring(place.size),
      leaving: false,
    };
  }

  /** The lead turns into someone else: a pop, then its shape and face blend over MORPH_SECONDS. */
  private changeLead(lead: Actor, next: CastId): void {
    if (lead.to === next) return;
    lead.from = lead.morph > 0.5 ? lead.to : lead.from;
    lead.to = next;
    lead.morph = this.calm ? 1 : 0;
    this.brains[next].pop();
  }

  /** Followers to match `wanted`: missing ones grow out of the lead, unwanted ones go back and melt in. */
  private recast(wanted: readonly CastId[]): void {
    const lead = this.actors[0];
    if (!lead) return;
    for (const actor of this.actors.slice(1)) actor.leaving = !wanted.includes(actor.to);
    for (const id of wanted) {
      if (this.actors.slice(1).some((actor) => actor.to === id)) continue;
      // A piece of the lead pinches off, small, and becomes the new character on its way to its place.
      const piece = this.actor(lead.to, id, {
        x: lead.x.value,
        y: lead.y.value,
        size: lead.size.value * 0.3,
      });
      this.actors.push(piece);
      this.brains[lead.to].pop(0.8);
    }
  }

  private startFlood(beat: Beat): void {
    const was = this.flood;
    const lead = this.actors[0];
    if (!was || !lead || (was.to.world === beat.world && was.to.word === beat.word)) return;
    if (this.calm) {
      this.flood = { ...was, from: beat, to: beat, radius: 0 };
      return;
    }
    this.flood = {
      from: was.radius === 0 ? was.to : was.from,
      to: beat,
      at: { x: lead.x.value * WALL_SCALE, y: lead.y.value * WALL_SCALE },
      radius: 0.001,
    };
  }

  /** Where each character should stand: the lead's place, and the rest in a row beside it (two by two on a phone). */
  private slots(beat: Beat): { x: number; y: number; size: number }[] {
    const place = this.wide ? beat.wide : beat.narrow;
    const half = STAGE_LENS.halfHeight;
    const centre = { x: place.x * half * this.aspect, y: place.y * half };
    const size = (place.size * 2 * half) / BODY_HEIGHT;
    const count = beat.cast.length;
    if (count <= 1) return [{ ...centre, size }];
    const each = size * (this.wide ? 0.62 : 0.55);
    return beat.cast.map((_, i) => {
      const [column, row] = this.wide ? [i - (count - 1) / 2, 0] : [(i % 2) - 0.5, Math.floor(i / 2) - 0.5];
      return { x: centre.x + column * each * 1.6, y: centre.y - row * each * 2, size: each };
    });
  }

  private moveActors(dt: number): void {
    const beat = this.beat;
    const lead = this.actors[0];
    if (!beat || !lead) return;
    const slots = this.slots(beat);
    const others = this.actors.slice(1).filter((actor) => !actor.leaving);
    this.actors.forEach((actor) => {
      const home = { x: lead.x.value, y: lead.y.value, size: lead.size.value * 0.3 };
      const slot = actor === lead ? slots[0] : actor.leaving ? home : slots[1 + others.indexOf(actor)];
      this.travel(actor, slot ?? home, dt);
      actor.morph = this.calm ? 1 : Math.min(1, actor.morph + dt / MORPH_SECONDS);
      if (actor.morph >= 1) actor.from = actor.to;
    });
    // Gone once it has melted back in.
    this.actors = this.actors.filter(
      (actor) =>
        !actor.leaving ||
        Math.hypot(actor.x.value - lead.x.value, actor.y.value - lead.y.value) > 0.25 * lead.size.value,
    );
  }

  /** Flies towards its place on springs; the brain feels the acceleration, so the body leans and lags. */
  /** Goo only while the cast moves: settled in a row, neighbours keep their own outlines instead of fusing. */
  private stepStir(dt: number): void {
    const moving = this.actors.some(
      (actor) => actor.leaving || Math.hypot(actor.x.velocity, actor.y.velocity) > 0.4,
    );
    this.stir = moving ? 1 : Math.max(0, this.stir - dt / STIR_SETTLE_SECONDS);
  }

  private travel(actor: Actor, to: { x: number; y: number; size: number }, dt: number): void {
    if (this.calm) {
      [actor.x.value, actor.y.value, actor.size.value] = [to.x, to.y, to.size];
      return;
    }
    const before = { x: actor.x.velocity, y: actor.y.velocity };
    stepSpring(actor.x, to.x, TRAVEL[0], TRAVEL[1], dt);
    stepSpring(actor.y, to.y, TRAVEL[0], TRAVEL[1], dt);
    stepSpring(actor.size, to.size, GROW[0], GROW[1], dt);
    const size = Math.max(actor.size.value, 0.05);
    const acceleration = {
      x: (actor.x.velocity - before.x) / dt / size,
      y: (actor.y.velocity - before.y) / dt / size,
    };
    if (dt > 0) this.brains[actor.to].feelTravel(acceleration, dt);
  }

  /** The new colour spreads fast, then slows as it reaches the corners; then it is simply the wall. */
  private stepFlood(dt: number): void {
    const flood = this.flood;
    if (!flood || flood.radius === 0) return;
    const reach = this.floodReach();
    flood.radius += (reach * 1.1 - flood.radius) * Math.min(1, dt * 2.4) + dt * 0.6;
    if (flood.radius < reach) return;
    this.flood = { ...flood, from: flood.to, radius: 0 };
  }

  /** How far the flood must spread from where it started to cover every corner of the wall. */
  private floodReach(): number {
    const at = this.flood?.at ?? { x: 0, y: 0 };
    const half = STAGE_LENS.halfHeight * WALL_SCALE;
    const corner = { x: half * this.aspect + Math.abs(at.x), y: half + Math.abs(at.y) };
    return Math.hypot(corner.x, corner.y) * 1.1;
  }

  /**
   * The giant word runs across the whole screen at the height the cast stands, so the text beside it and the bodies
   * in front of it both overlap it. Worked out every frame, so it follows the viewport.
   */
  private wordPlace(beat: Beat): WordPlace {
    const place = this.wide ? beat.wide : beat.narrow;
    const half = STAGE_LENS.halfHeight * WALL_SCALE;
    return { x: 0, y: place.y * half, halfWidth: half * this.aspect * 0.96 };
  }

  private wall(): WallFrame | undefined {
    const flood = this.flood;
    if (!flood) return undefined;
    const to = flood.radius === 0 ? flood.from : flood.to;
    return {
      from: this.walls[flood.from.world],
      to: this.walls[to.world],
      flood: { ...flood.at, radius: flood.radius },
      words: { from: flood.from.word, to: to.word },
      wordAt: { from: this.wordPlace(flood.from), to: this.wordPlace(to) },
    };
  }

  private stepBrains(dt: number): Record<CastId, Pose> {
    const step = (id: CastId) => this.brains[id].step(dt);
    return { pip: step("pip"), sterling: step("sterling"), bloop: step("bloop"), miso: step("miso") };
  }

  /** Floating, not standing: a slow bob, different for each so they never move in step. */
  private bob(actor: Actor): number {
    if (this.calm) return 0;
    const phase = this.order.indexOf(actor.to) * 1.7;
    return (
      (0.05 * Math.sin(this.time * 1.35 + phase) + 0.018 * Math.sin(this.time * 2.3 + phase)) *
      actor.size.value
    );
  }

  private bodyOf(actor: Actor, poses: Record<CastId, Pose>): BodyFrame {
    const morph = ease(actor.morph);
    return {
      at: [actor.x.value, actor.y.value + this.bob(actor), 0],
      size: Math.max(actor.size.value, 0.01),
      from: this.order.indexOf(actor.from),
      to: this.order.indexOf(actor.to),
      morph,
      pose: morph < 0.5 ? poses[actor.from] : poses[actor.to],
    };
  }

  /** A few loose drops orbiting the lead, at their own distances, tilts and speeds. */
  private drops(lead: Actor): (readonly [number, number, number, number])[] {
    const size = lead.size.value;
    return DROPS.map(({ far, pace, tilt }, i) => {
      const angle = this.time * pace + i * 2.4;
      return [
        lead.x.value + Math.cos(angle) * far * size * 0.95,
        lead.y.value + (Math.sin(angle) * tilt * 0.45 + Math.sin(this.time * 0.8 + i) * 0.08) * far * size,
        Math.sin(angle) * far * size * 0.6,
        (0.035 + 0.02 * (i % 3)) * size,
      ] as const;
    });
  }
}
