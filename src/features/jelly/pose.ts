import type { Deformation } from "./brain/deform";

/**
 * Everything the renderer needs for one frame: the contract between the brain (which decides) and the body (which
 * draws). Angles in radians, distances in body units, face values roughly 0–1.
 */
export type Pose = {
  /** Width and height scale about the floor; 1 is at rest. */
  squashX: number;
  squashY: number;
  /** Side-to-side tilt, lean towards the viewer, and turn (yaw) towards whatever it is looking at. */
  tilt: number;
  lean: number;
  yaw: number;
  /** Where the whole body has slid to (dragged, knocked by a hit), in body units. */
  shiftX: number;
  shiftY: number;
  /** Lift off the floor. */
  bounce: number;
  wobbleAmount: number;
  wobblePhase: number;
  /** A poke: where it landed in the face plane, how wide, and how deep it is pushed in right now. */
  dentX: number;
  dentY: number;
  dentRadius: number;
  dentDepth: number;
  /** A drag: where the jelly was grabbed and how far that spot is pulled right now. */
  grabX: number;
  grabY: number;
  pullX: number;
  pullY: number;
  /** A piece pulled off by a hard drag, flying back to melt in (radius 0 when there is none). */
  dropletX: number;
  dropletY: number;
  dropletZ: number;
  dropletRadius: number;
  /** 0 closed, 1 open, above 1 wide. */
  eyeOpen: number;
  /** Where the eyes look, −1 to 1. */
  lookX: number;
  lookY: number;
  /** 0 normal eyes, 1 happy crescents. */
  happy: number;
  /** 0 closed, 1 wide open. */
  mouthOpen: number;
  /** The lips' shape while talking: −1 round ("oo"), 0 neutral, +1 wide ("ee"). */
  mouthShape: number;
  /** −1 frown, 0 flat, 1 big smile. */
  smile: number;
  blush: number;
  /** Brows (and the upper lids that follow them): raised (+) or lowered (−); inner ends up (+, sad) or down (−,
   * cross); sly lifts the right brow and lowers the left. */
  browRaise: number;
  browSlant: number;
  browSly: number;
  /**
   * Ears, in radians out from straight up: the base half of each ear, and its tip (also absolute, so it can lag
   * behind the base and flop). About 0.55 and 1.05 at rest; π/2 is straight out to the side.
   */
  earLeft: number;
  earRight: number;
  earTipLeft: number;
  earTipRight: number;
  /** The whole body's stretch, shear and bend (a knock, a drag, a squeeze), kept to its volume. */
  deform: Deformation;
  /** A ripple running over the skin from a touch: where it started (face plane), its age in seconds, its height. */
  rippleX: number;
  rippleY: number;
  rippleAge: number;
  rippleAmount: number;
};
