import type { CastId } from "@/features/characters/cast";
import type { TravelScene } from "@/features/characters/travel-scenes";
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

/** A room as set out for a wide screen and for a phone. Pieces of one number must stand next to each other in the list. */
type Room = { wide: readonly Prop[]; narrow: readonly Prop[] };
/** Whose place it is, or for one of Miso's scenes, the place it happens in. */
export type RoomId = CastId | TravelScene;

/** The colours a room's shared pieces take: the lamp's cord and cap, and the plant's pot. */
type Trim = { metal: string };
const pipTrim: Trim = { metal: "#f2875f" };
const sterlingTrim: Trim = { metal: "#5f5eb3" };
const bloopTrim: Trim = { metal: "#8fbf3a" };
const misoTrim: Trim = { metal: "#2a9d91" };

/**
 * Pip's place: a jelly shelf with jars on the left, a glowing globe lamp hanging on the right, and a plant in a
 * pot. Pale tints of Pip's peach, so Pip stays the strongest colour; the plant is the one green.
 */
const pipRoom: Room = {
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
 * peach. `at` is the middle of the pot. `leafCount` trims the bush when a room is short of furniture slots.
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
 * pendant lamp right of him, and the one green plant far right. Pale tints of his navy-plum, so he stays the strongest colour.
 */
const sterlingRoom: Room = {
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
    // Between the setup panel and him when he steps aside, and clear of his head when he is back in the middle.
    ...lamp([1.9, 1.9, -1.4], 1, 0.85, sterlingTrim),
    // Three leaves: his table takes five shapes, and a room has 12 slots (MAX_PROPS).
    ...plant([5, -1.3, -1.8], 2, 1, sterlingTrim, 3),
  ],
  narrow: [
    ...lamp([1.15, 2.05, -1.6], 1, 0.7, sterlingTrim),
    ...plant([-1.12, -1.3, -1.6], 2, 0.5, sterlingTrim),
  ],
};

/**
 * Miso's place, between two trips: a packed suitcase, the lamp and the one green plant. Pale tints of teal, so Miso
 * stays the strongest colour. Only seen while a scene is being picked, so everything keeps clear of the setup panel:
 * right of it on a wide screen, above it on a phone.
 */
const misoRoom: Room = {
  wide: [
    ...suitcase([0.95, -1.5, -1.6], 0, 0.7),
    ...lamp([1.6, 1.9, -1.4], 1, 0.75, misoTrim),
    ...plant([5, -1.3, -1.8], 2, 1, misoTrim),
  ],
  narrow: [...lamp([1.2, 1.7, -1.6], 1, 0.6, misoTrim), ...suitcase([0, -0.3, -1.6], 0, 0.5)],
};

/** Who is behind it changes, the counter doesn't: a jelly top on a deeper front. `at` is the middle of the top. */
function counter([x, y, z]: Vec3, piece: number, scale = 1): Prop[] {
  return [
    {
      piece,
      shape: "box",
      at: [x, y, z],
      size: [1.2 * scale, 0.09 * scale, 0.44 * scale, 0.08 * scale],
      colour: "#c9f0ea",
    },
    {
      piece: piece + 1,
      shape: "box",
      at: [x, y - 0.68 * scale, z],
      size: [1.05 * scale, 0.58 * scale, 0.36 * scale, 0.14 * scale],
      colour: "#6fcbbf",
    },
  ];
}

/**
 * Small things on a teal wall: plain see-through jelly takes the wall's colour and goes muddy, so brass, china and
 * icing carry a little light of their own.
 */
const brass = { colour: "#ffb52e", glow: 0.1 } as const;
const china = { colour: "#ffffff", glow: 0.25 } as const;

/** A desk bell: a low dome and its button. `at` is where it stands. */
function bell([x, y, z]: Vec3, piece: number, scale = 1): Prop[] {
  const part = { ...brass, piece, blend: 0.03 * scale } as const;
  return [
    {
      ...part,
      shape: "box",
      at: [x, y + 0.14 * scale, z],
      size: [0.27 * scale, 0.14 * scale, 0.27 * scale, 0.14 * scale],
    },
    { ...part, shape: "sphere", at: [x, y + 0.34 * scale, z], size: [0.08 * scale] },
  ];
}

/** Two room keys hanging on their board. `at` is the middle of the board. */
function keyBoard([x, y, z]: Vec3, piece: number, scale = 1): Prop[] {
  const key = (dx: number, order: number): Prop[] => {
    const part = { ...brass, piece: piece + order, blend: 0.04 * scale } as const;
    return [
      { ...part, shape: "sphere", at: [x + dx * scale, y + 0.2 * scale, z + 0.2], size: [0.17 * scale] },
      {
        ...part,
        shape: "box",
        at: [x + dx * scale, y - 0.16 * scale, z + 0.2],
        size: [0.06 * scale, 0.24 * scale, 0.05 * scale, 0.04 * scale],
      },
    ];
  };
  return [
    {
      piece,
      shape: "box",
      at: [x, y, z],
      size: [0.95 * scale, 0.62 * scale, 0.08 * scale, 0.08 * scale],
      colour: "#8fdcd2",
    },
    ...key(-0.42, 1),
    ...key(0.42, 2),
  ];
}

/** The hotel scene: the front desk with its bell, and the keys on the wall. The learner came for one of them. */
const hotelRoom: Room = {
  wide: [
    ...counter([3.75, -0.85, -1.6], 0),
    ...bell([3.1, -0.76, -1.35], 2),
    ...keyBoard([-3.7, 0.35, -1.8], 3),
    ...lamp([1.9, 1.9, -1.4], 6, 0.75, misoTrim),
  ],
  narrow: [
    ...counter([1.05, -1.05, -1.6], 0, 0.48),
    ...bell([0.85, -1.0, -1.45], 2, 0.6),
    ...keyBoard([-1.1, -1.15, -1.7], 3, 0.48),
    ...lamp([1.2, 1.7, -1.6], 6, 0.6, misoTrim),
  ],
};

/** A cup with a handle. `at` is where it stands. */
function cup([x, y, z]: Vec3, piece: number, scale = 1): Prop[] {
  const part = { ...china, piece, blend: 0.05 * scale } as const;
  return [
    {
      ...part,
      shape: "box",
      at: [x, y + 0.2 * scale, z],
      size: [0.2 * scale, 0.2 * scale, 0.2 * scale, 0.1 * scale],
    },
    {
      ...part,
      shape: "box",
      at: [x + 0.27 * scale, y + 0.22 * scale, z],
      size: [0.09 * scale, 0.1 * scale, 0.04 * scale, 0.04 * scale],
    },
  ];
}

/** A small cake with a berry on top. `at` is where it stands. */
function cake([x, y, z]: Vec3, piece: number, scale = 1): Prop[] {
  return [
    {
      piece,
      shape: "box",
      at: [x, y + 0.19 * scale, z],
      size: [0.36 * scale, 0.19 * scale, 0.3 * scale, 0.09 * scale],
      colour: "#ffd2b8",
      glow: 0.15,
    },
    {
      piece: piece + 1,
      shape: "sphere",
      at: [x, y + 0.49 * scale, z],
      size: [0.13 * scale],
      colour: "#ff7a55",
      glow: 0.1,
    },
  ];
}

/** The menu on the wall: two lines nobody can read, so the learner has to ask. `at` is the middle of the board. */
function menuBoard([x, y, z]: Vec3, piece: number, scale = 1): Prop[] {
  const line = (dx: number, dy: number, half: number): Prop => ({
    piece: piece + 1,
    shape: "box",
    at: [x + dx * scale, y + dy * scale, z + 0.12],
    size: [half * scale, 0.07 * scale, 0.04 * scale, 0.04 * scale],
    colour: "#e9fbf8",
  });
  return [
    {
      piece,
      shape: "box",
      at: [x, y, z],
      size: [0.85 * scale, 0.68 * scale, 0.08 * scale, 0.08 * scale],
      colour: misoTrim.metal,
    },
    line(-0.1, 0.24, 0.5),
    line(-0.22, -0.16, 0.38),
  ];
}

/** The café scene: a counter with a cup and the last cake, and the menu on the wall. */
const cafeRoom: Room = {
  wide: [
    ...counter([3.75, -0.85, -1.6], 0),
    ...cup([3.05, -0.76, -1.35], 2),
    ...cake([4.1, -0.76, -1.45], 3),
    ...menuBoard([-3.7, 0.35, -1.8], 5),
    ...lamp([1.9, 1.9, -1.4], 7, 0.75, misoTrim),
  ],
  narrow: [
    ...counter([1.05, -1.05, -1.6], 0, 0.48),
    ...cup([0.75, -1.0, -1.45], 2, 0.6),
    ...cake([1.25, -1.0, -1.5], 3, 0.55),
    ...menuBoard([-1.1, -1.15, -1.7], 5, 0.48),
    ...lamp([1.2, 1.7, -1.6], 7, 0.6, misoTrim),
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

/**
 * Bloop's listening corner for the Ear round: a jelly speaker on the left where Pip has a shelf and Sterling a table,
 * with the same hanging lamp and plant as theirs. Pale tints of his lime, so Bloop stays the strongest colour.
 */
const bloopRoom: Room = {
  wide: [
    {
      shape: "box",
      at: [-3.7, -0.55, -1.6],
      size: [0.55, 0.85, 0.4, 0.2],
      colour: "#d4ee9e",
      piece: 0,
      blend: 0.06,
    },
    // The two cones face the room, sunk a little into the cabinet's front.
    { shape: "sphere", at: [-3.7, -0.1, -1.25], size: [0.2], colour: "#a8d64a", piece: 0, blend: 0.06 },
    { shape: "sphere", at: [-3.7, -0.85, -1.25], size: [0.3], colour: "#a8d64a", piece: 0, blend: 0.06 },
    ...lamp([3.5, 1.4, -1.4], 1, 1, bloopTrim),
    ...plant([3.9, -1.3, -1.8], 2, 1, bloopTrim),
  ],
  narrow: [...lamp([1.15, 2.05, -1.6], 1, 0.7, bloopTrim), ...plant([-1.12, -1.3, -1.6], 2, 0.5, bloopTrim)],
};

const rooms: Record<RoomId, Room> = {
  pip: pipRoom,
  sterling: sterlingRoom,
  bloop: bloopRoom,
  miso: misoRoom,
  cafe: cafeRoom,
  hotel: hotelRoom,
};

/** Pops in with a jelly overshoot, and out again before another room comes in. */
const POP = { stiffness: 90, damping: 9 } as const;
const SWING = { radians: 0.9, amount: 0.07 } as const;
const BOB = { radians: 1.3, amount: 0.035 } as const;

type Layout = { wide: boolean; aspect: number; calm: boolean };

/** The furniture of the room on stage: which room, how far it has popped in, and its gentle motion. */
export class Furniture {
  private room: RoomId | undefined;
  private wanted: RoomId | undefined;
  private readonly shown = spring(0);
  private time = 0;

  /** The room to show, or none. A new room waits for the old one to pop out first. */
  setRoom(room: RoomId | undefined): void {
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
