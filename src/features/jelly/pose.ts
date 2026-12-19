/**
 * Everything the renderer needs for one frame: the contract between the brain (which decides) and the body (which
 * draws). Angles in radians, distances in body units, face values roughly 0–1.
 */
export type Pose = {
  /** Width and height scale about the floor; 1 is at rest. */
  squashX: number;
  squashY: number;
  /** Side-to-side tilt and lean towards the viewer. */
  tilt: number;
  lean: number;
  /** Lift off the floor. */
  bounce: number;
  wobbleAmount: number;
  wobblePhase: number;
  /** A poke: where it landed in the face plane, how wide, and how deep it is pushed in right now. */
  dentX: number;
  dentY: number;
  dentRadius: number;
  dentDepth: number;
  /** 0 closed, 1 open, above 1 wide. */
  eyeOpen: number;
  /** Where the eyes look, −1 to 1. */
  lookX: number;
  lookY: number;
  /** 0 normal eyes, 1 happy crescents. */
  happy: number;
  /** 0 closed, 1 wide open. */
  mouthOpen: number;
  /** −1 frown, 0 flat, 1 big smile. */
  smile: number;
  blush: number;
};
