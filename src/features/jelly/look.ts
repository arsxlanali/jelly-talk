/**
 * What a jelly character is, as data (ADR 0007). The renderer and the brain read only this, so a new character is a
 * new `CharacterLook` in cast.ts, not new shader code. Units are "body units": the view spans about ±1.2 vertically.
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
  /** Body shading (top light, body, shadow side), face ink, cheeks and the inside of the mouth. Hex colours. */
  colors: { light: string; base: string; deep: string; ink: string; blush: string; mouth: string };
  /** Painted face, in the face plane: eye centres at ±eyeSpacing, eye half-size, mouth half-width. */
  face: {
    eyeSpacing: number;
    eyeY: number;
    eyeWidth: number;
    eyeHeight: number;
    mouthY: number;
    mouthWidth: number;
  };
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
    /** Pitch of its little sounds; 1 is Pip. */
    voicePitch: number;
  };
  /**
   * Still image for first paint and for devices without WebGL2: an SVG path in a 130 × 130 viewBox, framed like
   * the canvas (±1.2 body units).
   */
  posterPath: string;
};
