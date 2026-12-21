import type { CastId } from "@/features/characters/cast";
import { spring, stepSpring } from "../brain/spring";

type Vec3 = readonly [x: number, y: number, z: number];

/**
 * One jelly shape of a piece of furniture, in world units (the character stands at z = 0, the wall at z = −3).
 * Drawn with the same see-through jelly as the characters, without a face (DESIGN.md §4, the caller's room).
 */
export type Prop = {
  shape: "sphere" | "cone" | "box";
  at: Vec3;
  /** sphere: [radius]; cone: [bottom radius, top radius, height] (at = bottom); box: [half x, y, z, rounding]. */
  size: readonly number[];
  colour: string;
  /** Shapes with the same piece number melt together (a lamp's cord, shade and bulb); pieces stay apart. */
  piece: number;
  /** How far the piece's shapes melt into each other. */
  blend?: number;
  /** How deep the colour gets through thick jelly, per world unit. */
  density?: number;
  /** Light of its own (a bulb), 0–1. */
  glow?: number;
  /** A lamp swings on its cord; leaves bob. */
  motion?: "swing" | "bob";
};

/** A prop as the renderer takes it: the shape as a number and four size values. */
export type PropFrame = {
  shape: 0 | 1 | 2;
  at: Vec3;
  size: readonly [number, number, number, number];
  colour: string;
  piece: number;
  blend: number;
  density: number;
  glow: number;
};

const SHAPES = { sphere: 0, cone: 1, box: 2 } as const;
/** The desktop layout is set out for a 16:10 screen; narrower wide screens pull it in so nothing is cut off. */
const LAYOUT_ASPECT = 1.6;

/** The colours a room's shared pieces take: the lamp's cord and cap, and the plant's pot. */
type Trim = { metal: string };
const pipTrim: Trim = { metal: "#f2875f" };
const sterlingTrim: Trim = { metal: "#5f5eb3" };
const misoTrim: Trim = { metal: "#2a9d91" };

/**
 * Pip's place: a jelly shelf with jars on the left, a glowing globe lamp hanging on the right, and a plant in a
 * pot. Pale tints of Pip's peach, so Pip stays the strongest colour; the plant is the one green.
 */
const pipRoom: { wide: readonly Prop[]; narrow: readonly Prop[] } = {
  wide: [
    {
      shape: "box",
      at: [-3.6, 0.3, -1.6],
      size: [1.05, 0.09, 0.35, 0.08],
      colour: "#ffb38f",
      piece: 0,
      blend: 0.08,
    },
    {
      shape: "box",
      at: [-4.2, 0.82, -1.6],
      size: [0.26, 0.44, 0.26, 0.22],
      colour: "#ffe3d0",
      piece: 0,
      blend: 0.08,
    },
    {
      shape: "box",
      at: [-3.5, 0.66, -1.6],
      size: [0.24, 0.28, 0.24, 0.2],
      colour: "#ffd2b8",
      piece: 0,
      blend: 0.08,
    },
    { shape: "sphere", at: [-2.85, 0.68, -1.6], size: [0.3], colour: "#ff9f7a", piece: 0, blend: 0.08 },
    ...lamp([3.5, 1.4, -1.4], 1),
    ...plant([3.9, -1.3, -1.8], 2),
  ],
  narrow: [...lamp([1.15, 2.05, -1.6], 1, 0.7), ...plant([-1.12, -1.3, -1.6], 2, 0.5)],
};

/** A pendant globe: a cord from the ceiling, a small cap, and a glowing jelly globe. `at` is the globe's centre. */
function lamp([x, y, z]: Vec3, piece: number, scale = 1, trim = pipTrim): Prop[] {
  const common = { piece, blend: 0.06 * scale, motion: "swing" } as const;
  return [
    { ...common, shape: "cone", at: [x, y + 0.5 * scale, z], size: [0.035, 0.035, 3], colour: trim.metal },
    {
      ...common,
      shape: "box",
      at: [x, y + 0.5 * scale, z],
      size: [0.16 * scale, 0.09 * scale, 0.16 * scale, 0.07 * scale],
      colour: trim.metal,
    },
    {
      ...common,
      shape: "sphere",
      at: [x, y, z],
      size: [0.46 * scale],
      colour: "#fff1c9",
      glow: 0.55,
      density: 0.35,
    },
  ];
}

/**
 * A potted plant: a round pot and a bush of leaves on top, as two pieces so the leaves stay green and the pot
 * peach. `at` is the middle of the pot. A room short of slots (MAX_PROPS) takes fewer `leaves`.
 */
function plant([x, y, z]: Vec3, piece: number, scale = 1, trim = pipTrim, leafCount = 4): Prop[] {
  const leaf = { piece: piece + 1, blend: 0.07 * scale, colour: "#9fd36b", motion: "bob" } as const;
  const leaves: [number, number, number][] = [
    [-0.3, 0.55, 0.26],
    [0.3, 0.6, 0.25],
    [-0.12, 0.85, 0.27],
    [0.18, 0.95, 0.24],
  ];
  return [
    {
      piece,
      shape: "box",
      at: [x, y, z],
      size: [0.36 * scale, 0.3 * scale, 0.36 * scale, 0.14 * scale],
      colour: trim.metal,
    },
    ...leaves.slice(0, leafCount).map(([dx, dy, radius]): Prop => ({
      ...leaf,
      shape: "sphere",
      at: [x + dx * scale, y + dy * scale, z],
      size: [radius * scale],
    })),
  ];
}

/**
 * Sterling's interview room: calm and tidy. A side table with a mug and a short stack of books on the left, the
 * pendant lamp just left of centre, and the one green plant far right. Pale tints of his navy-plum, so he stays the strongest colour.
 */
const sterlingRoom: { wide: readonly Prop[]; narrow: readonly Prop[] } = {
  wide: [
    {
      shape: "box",
      at: [-3.7, -0.55, -1.6],
      size: [0.9, 0.08, 0.38, 0.07],
      colour: "#b9b8ea",
      piece: 0,
      blend: 0.08,
    },
    {
      shape: "box",
      at: [-3.7, -1.35, -1.6],
      size: [0.08, 0.75, 0.08, 0.06],
      colour: "#a3a2e0",
      piece: 0,
      blend: 0.08,
    },
    {
      shape: "box",
      at: [-4.1, -0.33, -1.6],
      size: [0.36, 0.07, 0.26, 0.05],
      colour: "#d9d8f6",
      piece: 3,
      blend: 0.05,
    },
    {
      shape: "box",
      at: [-4.08, -0.19, -1.6],
      size: [0.32, 0.07, 0.24, 0.05],
      colour: "#8f8ed6",
      piece: 3,
      blend: 0.05,
    },
    {
      shape: "cone",
      at: [-3.3, -0.47, -1.6],
      size: [0.17, 0.19, 0.38],
      colour: "#ffffff",
      piece: 4,
      blend: 0.04,
    },
    // Off-centre, so the room still works when he steps aside for his setup (the panel covers the left side).
    ...lamp([-1.2, 1.9, -1.4], 1, 0.85, sterlingTrim),
    ...plant([5, -1.3, -1.8], 2, 1, sterlingTrim, 3),
  ],
  narrow: [
    ...lamp([1.15, 2.05, -1.6], 1, 0.7, sterlingTrim),
    ...plant([-1.12, -1.3, -1.6], 2, 0.5, sterlingTrim),
  ],
};

/**
 * Miso's place, between two trips: a packed suitcase on the left, the lamp and the one green plant on the right. Pale
 * tints of teal, so Miso stays the strongest colour.
 */
const misoRoom: { wide: readonly Prop[]; narrow: readonly Prop[] } = {
  wide: [
    ...suitcase([-3.7, -1.1, -1.6], 0),
    ...lamp([3.5, 1.4, -1.4], 1, 0.85, misoTrim),
    ...plant([5, -1.3, -1.8], 2, 1, misoTrim),
  ],
  narrow: [
    // Lower than the others' lamps: the scene's facts run across the top of a phone.
    ...lamp([1.2, 1.7, -1.6], 1, 0.6, misoTrim),
    ...suitcase([-1.05, -1.3, -1.6], 0, 0.45),
  ],
};

/**
 * An old-fashioned suitcase standing on its long side: the case, its handle, and two straps round it (their own piece,
 * so they keep their colour). `at` is the middle of the case.
 */
function suitcase([x, y, z]: Vec3, piece: number, scale = 1): Prop[] {
  const strap = { piece: piece + 4, shape: "box", colour: misoTrim.metal } as const;
  return [
    {
      piece,
      shape: "box",
      at: [x, y, z],
      size: [0.98 * scale, 0.6 * scale, 0.3 * scale, 0.18 * scale],
      colour: "#8fdcd2",
    },
    {
      piece: piece + 5,
      shape: "box",
      at: [x, y + 0.68 * scale, z],
      size: [0.26 * scale, 0.11 * scale, 0.09 * scale, 0.08 * scale],
      colour: misoTrim.metal,
    },
    ...[-0.52, 0.52].map((dx): Prop => ({
      ...strap,
      at: [x + dx * scale, y, z],
      size: [0.09 * scale, 0.63 * scale, 0.34 * scale, 0.08 * scale],
    })),
  ];
}

/** Everyone who has the stage to themselves in a call has a room; Bloop's round plays on a bare one. */
const rooms: Partial<Record<CastId, { wide: readonly Prop[]; narrow: readonly Prop[] }>> = {
  pip: pipRoom,
  sterling: sterlingRoom,
  miso: misoRoom,
};

/** Pops in with a jelly overshoot, and out again before another room comes in. */
const POP = { stiffness: 90, damping: 9 } as const;
const SWING = { radians: 0.9, amount: 0.07 } as const;
const BOB = { radians: 1.3, amount: 0.035 } as const;

type Layout = { wide: boolean; aspect: number; calm: boolean };

/** The furniture of the room on stage: which room, how far it has popped in, and its gentle motion. */
export class Furniture {
  private room: CastId | undefined;
  private wanted: CastId | undefined;
  private readonly shown = spring(0);
  private time = 0;

  /** The room to show, or none. A new room waits for the old one to pop out first. */
  setRoom(room: CastId | undefined): void {
    this.wanted = room;
    if (this.room === undefined) this.room = room;
  }

  step(dt: number, { wide, aspect, calm }: Layout): PropFrame[] {
    this.time += dt;
    if (this.wanted !== this.room && this.shown.value < 0.02) this.room = this.wanted;
    const target = this.room !== undefined && this.room === this.wanted ? 1 : 0;
    if (calm) Object.assign(this.shown, { value: target, velocity: 0 });
    else stepSpring(this.shown, target, POP.stiffness, POP.damping, dt);

    const room = this.room === undefined ? undefined : rooms[this.room];
    const scale = Math.max(0, this.shown.value);
    if (!room || scale < 0.01) return [];
    const squeeze = wide ? Math.min(1, aspect / LAYOUT_ASPECT) : 1;
    return (wide ? room.wide : room.narrow).map((prop, index) =>
      this.frame(prop, index, { squeeze, scale, still: calm }),
    );
  }

  private frame(
    prop: Prop,
    index: number,
    how: { squeeze: number; scale: number; still: boolean },
  ): PropFrame {
    const [x, y, z] = prop.at;
    const swing =
      prop.motion === "swing" && !how.still ? Math.sin(this.time * SWING.radians) * SWING.amount : 0;
    const bob =
      prop.motion === "bob" && !how.still ? Math.sin(this.time * BOB.radians + index) * BOB.amount : 0;
    const [a = 0, b = 0, c = 0, d = 0] = prop.size.map((value) => value * how.scale);
    const size = [a, b, c, d] as const;
    return {
      shape: SHAPES[prop.shape],
      at: [x * how.squeeze + swing, y + bob, z],
      size,
      colour: prop.colour,
      piece: prop.piece,
      blend: (prop.blend ?? 0) * how.scale,
      density: prop.density ?? 1.1,
      glow: (prop.glow ?? 0) * how.scale,
    };
  }
}
