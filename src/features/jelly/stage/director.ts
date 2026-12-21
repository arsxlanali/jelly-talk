import type { CastId } from "@/features/characters/cast";
import type { Mood } from "../brain/expressions";
import { JellyBrain } from "../brain/jelly-brain";
import { spring, stepSpring, type Spring } from "../brain/spring";
import type { CharacterLook } from "../look";
import type { Pose } from "../pose";
import type { BodyFrame, PodiumFrame, SceneFrame, WallFrame, WordPlace } from "../render/renderer";
import { RING_TILT, WALL_Z } from "../render/shader";
import { deepestContact, type StageRect } from "./contact";
import { Furniture, type RoomId } from "./furniture";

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
  /** The room the beat is in: its jelly furniture pops in around the cast (a call, or setting one up). */
  room?: RoomId;
};

/** The stage's camera: half the view height at the bodies' plane, and its distance. Far, so edges barely distort. */
export const STAGE_LENS = { halfHeight: 3, camera: 10 } as const;

/** A character as the camera sees it on the front plane, with its depth. */
export type Placement = { id: CastId; x: number; y: number; z: number; size: number };
/** A character at size 1 is about this tall, in world units. */
const BODY_HEIGHT = 1.9;
const MORPH_SECONDS = 0.7;
/** The part of a body text bumps into: a circle this big (world units at size 1), a little inside the outline. */
const BODY_RADIUS = 0.8;
/** How much of a press moves the body aside, up to a share of its radius; the rest squashes it. */
const SHOVE = 0.75;
const MAX_SHOVE = 0.6;
const SHOVE_SPRING: readonly [number, number] = [30, 5];
/** How far a press can squash a body (pinch scale at full depth). */
const SQUASH = 0.4;
/** In a character select, the friends round the ring from the pick are this big at the back (in a call, smaller). */
const SIDEKICK = 0.5;
const AUDIENCE = 0.34;
const RING_TURN: readonly [number, number] = [22, 7.5];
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
  /** Depth: 0 at the front of the stage, negative further back (only the character select's ring uses it). */
  z: Spring;
  size: Spring;
  /** Off to melt back into the lead. */
  leaving: boolean;
  /** Pushed aside by the page's text, on its own soft spring so it wobbles back when the text has passed. */
  shoveX: Spring;
  shoveY: Spring;
  /** Where text is pressing into it right now (world units), to look at. */
  pressedAt: Point | undefined;
  /** 1 while it is the select's pick (its podium raised and in the light), easing between. */
  lit: Spring;
  /** How grey it is (0–1): locked friends in a select fade towards grey, and partly back when picked. */
  grey: Spring;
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

type Slot = { x: number; y: number; z: number; size: number };

/** How grey a locked friend is: waiting at the back of the ring, or picked and hopeful (half its colour back). */
const GREY_WAITING = 0.72;
const GREY_HOPEFUL = 0.36;
/** The pick's podium rises by this share of its size, so the chosen one stands above the rest. */
const PODIUM_RISE = 0.1;

/** An angle brought into (−π, π], so the ring always turns the short way round. */
const wrapAngle = (angle: number) => angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));

/** The loose drops: how far out each orbits (in body heights), how fast (radians a second) and how tilted. */
const DROPS = [
  { far: 1.25, pace: 0.21, tilt: 0.5 },
  { far: 1.45, pace: -0.15, tilt: -0.8 },
  { far: 1.2, pace: 0.18, tilt: 0.15 },
  { far: 1.6, pace: 0.12, tilt: 0.9 },
  { far: 1.35, pace: -0.25, tilt: -0.3 },
] as const;

/** In a room the call's name and goal stand right above the star, so the drops rise only this share of their way up. */
const LOW_CEILING = 0.55;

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
  private readonly furniture = new Furniture();
  private aspect = 16 / 9;
  private wide = true;
  private calm = false;
  private time = 0;
  /** How much of their way up the drops may rise: all of it, or less in a room. */
  private readonly dropsRise = spring(1);
  /** 1 while bodies split, travel or melt back (they stay stringy, joined by goo), easing to 0 once they stand still. */
  private stir = 0;
  private pointer: Point | undefined;
  private obstacles: readonly StageRect[] = [];
  /** The characters text is squashing. By name, not by actor: an actor can turn into someone else mid-press. */
  private squashed: ReadonlySet<CastId> = new Set();
  private presses: number[] = [];
  private spotlight: CastId | undefined;
  /** In a call: the friends shrink back and watch, so the one you talk to has the stage. */
  private focus = false;
  /** How far the select's ring has turned (radians); its floor's height at the front; how much the podiums show. */
  private ringAngle = spring(0);
  private ringFloor = 0;
  private podiumsShown = spring(0);
  /** Friends that come with Plus: in a select they wait greyish and sad, and wake up halfway when picked. */
  private locked: ReadonlySet<CastId> = new Set();
  /** The mood the page wants for the star (from its call), and the moods last given to each brain. */
  private starMood: Mood | undefined;
  private readonly moods = new Map<CastId, Mood>();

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
    this.furniture.setRoom(beat.room);
    const lead = this.actors[0];
    if (!lead) {
      this.start(beat);
      return;
    }
    this.changeLead(lead, beat.cast[0] ?? lead.to);
    this.recast(beat.cast.slice(1));
    this.startFlood(beat);
  }

  /** Which friends are locked (Plus, not yet unlocked). */
  setLocked(ids: readonly CastId[]): void {
    this.locked = new Set(ids);
  }

  /** The star's mood from the page (how its call is going); a locked star's hope wins over it. */
  setStarMood(mood: Mood | undefined): void {
    this.starMood = mood;
  }

  /** Where the pointer is (world units at the bodies' plane): characters watch it when nothing else has their eye. */
  setPointer(point: Point | undefined): void {
    this.pointer = point;
  }

  /** The page's text, as boxes on the stage: a body they run into is pushed aside and squashed until they pass. */
  setObstacles(rects: readonly StageRect[]): void {
    this.obstacles = rects;
  }

  /** How hard each box (same order as `setObstacles`) presses into a body this frame, 0–1, so it can give a little too. */
  pressOn(): readonly number[] {
    return this.presses;
  }

  /**
   * A character select: the picked friend steps into the middle, big, with the drops orbiting it; the rest stand
   * smaller beside it (above it on a phone) in the cast's order and turn to look at it. Picking another slides the row along.
   */
  setSpotlight(id: CastId | undefined): void {
    if (id === this.spotlight) return;
    this.spotlight = id;
    if (id) this.brains[id].pop(0.6);
  }

  /** In a call the friends beside the picked one shrink back to watch. */
  setFocus(focus: boolean): void {
    this.focus = focus;
  }

  /** A character's brain, for what the page feeds it directly: its mood, a call, the voices' loudness. */
  brainOf(id: CastId): JellyBrain {
    return this.brains[id];
  }

  /** Who has the stage: the friend in the spotlight if it is on stage, else the lead. */
  private star(): Actor | undefined {
    return this.actors.find((actor) => actor.to === this.spotlight && !actor.leaving) ?? this.actors[0];
  }

  /** Where the star stands and how big, for what rides along with it on the page (its bubble, the poke button). */
  starPlacement(): Placement | undefined {
    const star = this.star();
    return star && this.placements().find((placed) => placed.id === star.to);
  }

  /** The character under a point, its brain and the point in its own body units (for pokes, drags and pinches). */
  touchAt(point: Point): { id: CastId; brain: JellyBrain; local: Point; size: number } | undefined {
    // Front to back, so a friend peeking over the pick's head is only touched where it shows.
    const frontFirst = [...this.actors].sort((a, b) => b.z.value - a.z.value);
    for (const actor of frontFirst) {
      if (actor.leaving) continue;
      const local = this.toLocal(actor, point);
      const { x, y, radiusX, radiusY } = this.looks[actor.to].hitArea;
      if (((local.x - x) / radiusX) ** 2 + ((local.y - y) / radiusY) ** 2 <= 1) {
        return {
          id: actor.to,
          brain: this.brains[actor.to],
          local,
          size: actor.size.value * this.nearness(actor),
        };
      }
    }
    return undefined;
  }

  /** A point in a given character's body units, to keep following the one being dragged. */
  localOf(id: CastId, point: Point): Point | undefined {
    const actor = this.actors.find((candidate) => candidate.to === id && !candidate.leaving);
    return actor && this.toLocal(actor, point);
  }

  /**
   * Each character on stage (not melting away) as the camera sees it, at the front plane: where it is, how big, and
   * how far back (`z`), for what rides along with it on the page (badges, bubbles, the still posters).
   */
  placements(): Placement[] {
    return this.actors
      .filter((actor) => !actor.leaving)
      .map((actor) => {
        const near = this.nearness(actor);
        return {
          id: actor.to,
          x: (actor.x.value + actor.shoveX.value) * near,
          y: (actor.y.value + actor.shoveY.value) * near,
          z: actor.z.value,
          size: actor.size.value * near,
        };
      });
  }

  /** How much bigger the camera shows something at the actor's depth than at the front plane (1 at the front). */
  private nearness(actor: Actor): number {
    return STAGE_LENS.camera / (STAGE_LENS.camera - actor.z.value);
  }

  /** A point on the front plane, carried back along the camera's ray to the actor's depth, in its body units. */
  private toLocal(actor: Actor, point: Point): Point {
    const size = Math.max(actor.size.value, 1e-3);
    const back = 1 / this.nearness(actor);
    return {
      x: (point.x * back - actor.x.value - actor.shoveX.value) / size,
      y: (point.y * back - this.bob(actor) - actor.y.value - actor.shoveY.value) / size,
    };
  }

  step(dt: number): SceneFrame {
    const delta = Math.min(dt, 0.1);
    this.time += delta;
    stepSpring(this.dropsRise, this.beat?.room ? LOW_CEILING : 1, ...TRAVEL, delta);
    const poses = this.stepBrains(delta);
    this.moveActors(delta);
    this.stepFlood(delta);
    this.stepStir(delta);
    this.stepContacts(delta);
    this.stepLooks(delta);
    this.aimEyes();
    const lead = this.actors[0];
    const star = this.star();
    return {
      bodies: this.actors.map((actor) => this.bodyOf(actor, poses)),
      goo: lead ? lead.size.value * (0.06 + 0.29 * this.stir) : 0,
      drops: star && !this.calm ? this.drops(star) : [],
      props: this.furniture.step(delta, { wide: this.wide, aspect: this.aspect, calm: this.calm }),
      wall: this.wall(),
      time: this.time,
    };
  }

  private start(beat: Beat): void {
    const lead = beat.cast[0] ?? "pip";
    const place = this.slots(beat)[0] ?? { x: 0, y: 0, size: 1 };
    this.actors = [this.actor(lead, lead, place)];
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
      z: spring(0),
      size: spring(place.size),
      leaving: false,
      shoveX: spring(0),
      shoveY: spring(0),
      pressedAt: undefined,
      lit: spring(0),
      grey: spring(0),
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

  /**
   * Where each character in the beat should stand, in the beat's cast order: the lead's place, and the rest in a row
   * beside it (two by two on a phone), or a character select's ring around the friend in the spotlight.
   */
  private slots(beat: Beat): Slot[] {
    const place = this.wide ? beat.wide : beat.narrow;
    const half = STAGE_LENS.halfHeight;
    const centre = { x: place.x * half * this.aspect, y: place.y * half };
    const size = (place.size * 2 * half) / BODY_HEIGHT;
    const count = beat.cast.length;
    if (count <= 1) return [{ ...centre, z: 0, size }];
    if (this.ringStar(beat) >= 0) return this.ringSlots(count, centre, size);
    const each = size * (this.wide ? 0.62 : 0.55);
    return beat.cast.map((_, i) => {
      const [column, row] = this.wide ? [i - (count - 1) / 2, 0] : [(i % 2) - 0.5, Math.floor(i / 2) - 0.5];
      return { x: centre.x + column * each * 1.6, y: centre.y - row * each * 2, z: 0, size: each };
    });
  }

  /** The spotlit friend's place in the beat's cast, or −1 when there is no character select. */
  private ringStar(beat: Beat): number {
    return this.spotlight && beat.cast.length > 1 ? beat.cast.indexOf(this.spotlight) : -1;
  }

  /**
   * The character select: the cast stands round a ring on a floor seen from a little above, the pick at the front at
   * full size. Round the ring the others get smaller and further back, rising with the floor, so the one at the back
   * peeks over the pick's head. Turning the ring brings another to the front. Narrow enough to fit the screen.
   */
  private ringSlots(count: number, centre: Point, full: number): Slot[] {
    const side = full * (this.focus ? AUDIENCE : SIDEKICK);
    const halfWidth = STAGE_LENS.halfHeight * this.aspect * 0.92;
    const radius = Math.min(full * (this.wide ? 1.75 : 1.2), halfWidth - side * 0.8);
    const floor = centre.y - full * 1.05;
    this.ringFloor = floor;
    return Array.from({ length: count }, (_, i) => {
      const turn = (i * 2 * Math.PI) / count + this.ringAngle.value;
      const front = (1 + Math.cos(turn)) / 2;
      const size = side + (full - side) * front ** 3;
      const z = -radius * (1 - Math.cos(turn));
      const rise = full * PODIUM_RISE * front ** 4;
      return {
        x: centre.x + radius * Math.sin(turn),
        y: floor - RING_TILT * z + rise + size * 0.95,
        z,
        size,
      };
    });
  }

  /** Turns the ring the short way round until the pick is at the front, and fades its floor in or out. */
  private turnRing(beat: Beat, dt: number): void {
    const star = this.ringStar(beat);
    stepSpring(this.podiumsShown, star >= 0 ? 1 : 0, 30, 9, dt);
    if (star < 0) return;
    const wanted = (-star * 2 * Math.PI) / beat.cast.length;
    const target = this.ringAngle.value + wrapAngle(wanted - this.ringAngle.value);
    if (this.calm) this.ringAngle.value = target;
    else stepSpring(this.ringAngle, target, ...RING_TURN, dt);
  }

  private moveActors(dt: number): void {
    const beat = this.beat;
    const lead = this.actors[0];
    if (!beat || !lead) return;
    this.turnRing(beat, dt);
    const slots = this.slots(beat);
    this.actors.forEach((actor) => {
      const home = { x: lead.x.value, y: lead.y.value, z: lead.z.value, size: lead.size.value * 0.3 };
      const slot = actor === lead ? slots[0] : actor.leaving ? home : slots[beat.cast.indexOf(actor.to)];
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

  /** Goo only while the cast moves: settled in a row, neighbours keep their own outlines instead of fusing. */
  private stepStir(dt: number): void {
    const moving = this.actors.some(
      (actor) => actor.leaving || Math.hypot(actor.x.velocity, actor.y.velocity) > 0.4,
    );
    this.stir = moving ? 1 : Math.max(0, this.stir - dt / STIR_SETTLE_SECONDS);
  }

  /**
   * Text running into a body shoves it aside on a soft spring and squashes it along the push (a pinch, so its face
   * goes "squished"); once the text has passed it springs back with a shiver. Measured from where the body stands,
   * not where it was shoved to, so the push settles instead of chasing itself.
   */
  private stepContacts(dt: number): void {
    this.presses = this.obstacles.map(() => 0);
    const squashed = new Set<CastId>();
    for (const actor of this.actors) {
      const radius = actor.size.value * BODY_RADIUS;
      const centre = { x: actor.x.value, y: actor.y.value + this.bob(actor) };
      const contact = actor.leaving || this.calm ? undefined : deepestContact(centre, radius, this.obstacles);
      // Capped, so a big card squashes a body instead of sliding it out of sight behind the card.
      const shove = contact ? Math.min(contact.depth * SHOVE, radius * MAX_SHOVE) : 0;
      stepSpring(actor.shoveX, contact ? contact.push.x * shove : 0, ...SHOVE_SPRING, dt);
      stepSpring(actor.shoveY, contact ? contact.push.y * shove : 0, ...SHOVE_SPRING, dt);
      actor.pressedAt = contact?.at;
      if (contact) {
        const depth = Math.min(1, contact.depth / Math.max(radius, 1e-3));
        this.brains[actor.to].pinch(1 - SQUASH * depth, Math.atan2(contact.push.y, contact.push.x));
        this.presses[contact.index] = Math.max(this.presses[contact.index] ?? 0, depth);
        squashed.add(actor.to);
      }
    }
    for (const id of this.squashed) if (!squashed.has(id)) this.brains[id].pinch(undefined);
    this.squashed = squashed;
  }

  /** Eyes go to the text pressing in, else to the friend in the spotlight, else to the pointer. */
  private aimEyes(): void {
    const star = this.spotlight ? this.star() : undefined;
    for (const actor of this.actors) {
      const watching = star && star !== actor ? { x: star.x.value, y: star.y.value } : undefined;
      const target = actor.pressedAt ?? watching ?? this.pointer;
      this.brains[actor.to].setPointer(target && this.toLocal(actor, target));
    }
  }

  /** Flies towards its place on springs; the brain feels the acceleration, so the body leans and lags. */
  private travel(actor: Actor, to: Slot, dt: number): void {
    if (this.calm) {
      [actor.x.value, actor.y.value, actor.z.value, actor.size.value] = [to.x, to.y, to.z, to.size];
      return;
    }
    const before = { x: actor.x.velocity, y: actor.y.velocity };
    stepSpring(actor.x, to.x, TRAVEL[0], TRAVEL[1], dt);
    stepSpring(actor.y, to.y, TRAVEL[0], TRAVEL[1], dt);
    stepSpring(actor.z, to.z, TRAVEL[0], TRAVEL[1], dt);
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
      quiet: this.obstacles.map(({ left, bottom, right, top }) => [left, bottom, right, top] as const),
      podiums: this.podiums(),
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

  /**
   * The select's podiums, one under each character, following it round the ring: the top at its feet, the bottom on
   * the tilted floor, so the pick's raised podium is taller. Faded in and out with the select.
   */
  private podiums(): PodiumFrame[] {
    const shown = Math.max(0, Math.min(1, this.podiumsShown.value));
    if (shown < 0.01) return [];
    return this.actors
      .filter((actor) => !actor.leaving)
      .map((actor) => {
        const size = actor.size.value;
        const z = actor.z.value;
        return {
          x: actor.x.value,
          top: actor.y.value - size * 0.95,
          z,
          radius: size * 0.78,
          bottom: this.ringFloor - RING_TILT * z - size * 0.14,
          lit: Math.max(0, Math.min(1, actor.lit.value)),
          shown,
        };
      });
  }

  /**
   * In a select, how each friend looks and feels: the pick lit on its podium; locked friends greyish and sad at the
   * back, and hopeful with half their colour back when picked. Outside a select nobody is grey.
   */
  private stepLooks(dt: number): void {
    const select = this.beat !== undefined && this.ringStar(this.beat) >= 0;
    const star = this.star();
    for (const actor of this.actors) {
      const picked = actor === star;
      const locked = select && this.locked.has(actor.to);
      stepSpring(actor.lit, select && picked ? 1 : 0, 40, 10, dt);
      stepSpring(actor.grey, locked ? (picked ? GREY_HOPEFUL : GREY_WAITING) : 0, 18, 7, dt);
      this.feel(actor.to, this.moodOf(picked, locked));
    }
  }

  /** Locked: hopeful when picked, sad while waiting. Otherwise the beat's mood, or the page's for the star. */
  private moodOf(picked: boolean, locked: boolean): Mood {
    const calm = this.beat?.mood ?? "neutral";
    if (locked) return picked ? "encouraging" : "sad";
    return picked ? (this.starMood ?? calm) : calm;
  }

  /** Gives a brain its mood only when it changes, so its expression isn't restarted every frame. */
  private feel(id: CastId, mood: Mood): void {
    if (this.moods.get(id) === mood) return;
    this.moods.set(id, mood);
    this.brains[id].setMood(mood);
  }

  private bodyOf(actor: Actor, poses: Record<CastId, Pose>): BodyFrame {
    const morph = ease(actor.morph);
    return {
      at: [
        actor.x.value + actor.shoveX.value,
        actor.y.value + this.bob(actor) + actor.shoveY.value,
        actor.z.value,
      ],
      size: Math.max(actor.size.value, 0.01),
      from: this.order.indexOf(actor.from),
      to: this.order.indexOf(actor.to),
      morph,
      pose: morph < 0.5 ? poses[actor.from] : poses[actor.to],
      grey: Math.max(0, Math.min(1, actor.grey.value)),
    };
  }

  /** A few loose drops orbiting the star, at their own distances, tilts and speeds. */
  private drops(star: Actor): (readonly [number, number, number, number])[] {
    const size = star.size.value;
    return DROPS.map(({ far, pace, tilt }, i) => {
      const angle = this.time * pace + i * 2.4;
      const height = Math.sin(angle) * tilt * 0.45 + Math.sin(this.time * 0.8 + i) * 0.08;
      return [
        star.x.value + Math.cos(angle) * far * size * 0.95,
        star.y.value + (height > 0 ? height * this.dropsRise.value : height) * far * size,
        Math.sin(angle) * far * size * 0.6,
        (0.035 + 0.02 * (i % 3)) * size,
      ] as const;
    });
  }
}
