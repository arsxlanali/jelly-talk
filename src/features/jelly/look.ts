/**
 * What a jelly character is, as data (ADR 0007). The renderer and the brain read only this, so a new character is a
 * new `CharacterLook` in cast.ts, not new shader code. Units are "body units": the character's box spans ±1.2 vertically.
 */

export type Vec3 = readonly [x: number, y: number, z: number];

/** The shape kit. Parts after the first are blended in with a smooth minimum of radius `blend` (0 = hard union). */
export type JellyPart =
  | { shape: "sphere"; at: Vec3; radius: number; blend: number }
  /** A cone with rounded ends: `at` is the centre of the bottom sphere, `height` is the distance to the top one. */
  | { shape: "roundCone"; at: Vec3; bottomRadius: number; topRadius: number; height: number; blend: number }
  | { shape: "roundBox"; at: Vec3; halfSize: Vec3; rounding: number; blend: number };

export const MAX_PARTS = 4;

export type CharacterLook = {
  /** One to four parts, blended in order. */
  parts: readonly JellyPart[];
  /** Height the body rests on; squash and stretch are anchored here. */
  floorY: number;
  /** Where a poke counts as touching the body: an ellipse in the face plane. */
  hitArea: { x: number; y: number; radiusX: number; radiusY: number };
  /**
   * The jelly's colour (`base`, which also sets what it absorbs), face ink, cheeks and inside of the mouth; `light`
   * and `deep` shade the still poster. Hex colours.
   */
  colors: { light: string; base: string; deep: string; ink: string; blush: string; mouth: string };
  /**
   * The face, in body units: glossy eye beads at ±eyeSpacing sunk to `eyeDepth` (the z of the body's front surface
   * there), and a mouth painted on the skin.
   */
  face: {
    eyeSpacing: number;
    eyeY: number;
    eyeWidth: number;
    eyeHeight: number;
    eyeDepth: number;
    mouthY: number;
    mouthWidth: number;
  };
  /**
   * Two floppy jelly ears grown out of the head (mirrored): where the right one's root sits inside the body (x, y),
   * how long it is from root to tip and how thick at its widest. Each ear bends in the middle, so its tip flops.
   * Optional: a character without ears leaves it out.
   */
  ears?: { root: readonly [x: number, y: number]; length: number; radius: number };
  /** How strongly the jelly absorbs light: higher looks deeper and more saturated in thick places. */
  density: number;
  /**
   * How milky the jelly is (0–1): light scattered inside it, which shows the body's own colour and hides what is
   * behind. Left out, a body is as clear as most of the cast (`CLEAR_MILK` in renderer.ts).
   */
  milk?: number;
  personality: {
    /** Multiplies spring stiffness: higher feels firmer and quicker. */
    springiness: number;
    /** How much the body wobbles after a poke (0 = none). */
    wobble: number;
    /** Seconds per breath. */
    breathSeconds: number;
    /** Random gap between blinks, in seconds. */
    blinkEvery: readonly [min: number, max: number];
    /** How high it hops when poked (0 = it doesn't). */
    hop: number;
    /** Scales nods, bounces and stretches in conversation: bubbly characters move big, deadpan ones barely. */
    energy: number;
  };
  /**
   * Still image for first paint and for devices without WebGL2: an SVG path in a 130 × 130 viewBox, framed like
   * the character's box (±1.2 body units).
   */
  posterPath: string;
};
