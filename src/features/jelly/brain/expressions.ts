/** Moods a character holds for a while (set from outside: the call state, later the model's answer). */
export type Mood = "neutral" | "happy" | "listening" | "thinking" | "surprised" | "encouraging" | "sad";

/** Short reactions the brain plays over the mood (a poke, too many pokes), and the face it pulls while held. */
export type Reaction = "giggle" | "startled" | "stretched" | "ouch" | "annoyed" | "squished";

/** Targets the face and body springs move towards. */
export type Expression = {
  smile: number;
  happy: number;
  eyeOpen: number;
  mouthOpen: number;
  blush: number;
  tilt: number;
  lean: number;
  /** Fixed gaze (thinking looks up and away); undefined follows the pointer or glances around. */
  gaze?: readonly [x: number, y: number];
  /** Brows, which the upper lids follow: raise, slant (+ worried, − cross) and sly (one up, one down). */
  brow?: readonly [raise: number, slant: number, sly?: number];
  /**
   * Arm angles from hanging down (radians); ARMS_REST is the rest pose. Past about 2.2 a raised arm disappears
   * into the widest part of a drop-shaped body, so "arms up" stops there.
   */
  arms?: readonly [left: number, right: number];
};

/**
 * The faces. Engineer feedback after the first real call: the call poses were "too subtle", so they are big on
 * purpose. Brows and arms carry most of the feeling at phone size, where the mouth is a few pixels wide.
 */
export const expressions: Record<Mood | Reaction, Expression> = {
  neutral: { smile: 0.35, happy: 0, eyeOpen: 1, mouthOpen: 0, blush: 0.25, tilt: 0, lean: 0 },
  happy: {
    smile: 1,
    happy: 1,
    eyeOpen: 1,
    mouthOpen: 0.2,
    blush: 0.75,
    tilt: 0.12,
    lean: 0.05,
    brow: [0.35, 0.15],
    arms: [1.5, 1.5],
  },
  // All ears: brows up and soft, one arm a little forward, leaning in.
  listening: {
    smile: 0.3,
    happy: 0,
    eyeOpen: 1.22,
    mouthOpen: 0,
    blush: 0.3,
    tilt: 0.16,
    lean: 0.28,
    brow: [0.45, 0.25],
    arms: [1.05, 0.7],
  },
  // "Hmm": one brow up, an arm raised as if to scratch its head, eyes up and away.
  thinking: {
    smile: 0,
    happy: 0,
    eyeOpen: 0.7,
    mouthOpen: 0,
    blush: 0.15,
    tilt: -0.2,
    lean: -0.1,
    gaze: [0.8, 0.85],
    brow: [0.15, -0.1, 0.9],
    arms: [0.7, 2],
  },
  surprised: {
    smile: 0,
    happy: 0,
    eyeOpen: 1.5,
    mouthOpen: 0.5,
    blush: 0.4,
    tilt: -0.06,
    lean: -0.2,
    brow: [1, 0.1],
    arms: [2.1, 2.1],
  },
  encouraging: {
    smile: 0.8,
    happy: 0.6,
    eyeOpen: 1.05,
    mouthOpen: 0.1,
    blush: 0.55,
    tilt: 0.18,
    lean: 0.12,
    brow: [0.4, 0.2],
    arms: [1, 1.9],
  },
  // Deflated: worried brows that pull the lids down at the outer corners, eyes on the floor, arms melted in.
  sad: {
    smile: -0.55,
    happy: 0,
    eyeOpen: 0.7,
    mouthOpen: 0,
    blush: 0.1,
    tilt: 0.1,
    lean: -0.15,
    gaze: [0, -0.75],
    brow: [0, 0.9],
    arms: [0.35, 0.35],
  },
  giggle: {
    smile: 1,
    happy: 1,
    eyeOpen: 1,
    mouthOpen: 0.38,
    blush: 0.9,
    tilt: 0,
    lean: 0,
    brow: [0.3, 0.2],
    arms: [1.6, 1.6],
  },
  startled: {
    smile: -0.25,
    happy: 0,
    eyeOpen: 1.4,
    mouthOpen: 0.3,
    blush: 0.5,
    tilt: 0,
    lean: -0.12,
    brow: [1, 0],
    arms: [2.05, 2.05],
  },
  // A hard hit: eyes squeezed shut in pain, arms thrown up; then a glare straight at whoever did it.
  ouch: {
    smile: -0.45,
    happy: 0,
    eyeOpen: 0.04,
    mouthOpen: 0.4,
    blush: 0.95,
    tilt: 0,
    lean: -0.18,
    brow: [-0.2, 0.7],
    arms: [2.2, 2.2],
  },
  annoyed: {
    smile: -0.35,
    happy: 0,
    eyeOpen: 0.75,
    mouthOpen: 0,
    blush: 0.65,
    tilt: -0.1,
    lean: 0.08,
    gaze: [0, 0],
    brow: [-0.55, -0.8, 0.4],
    arms: [0.55, 0.55],
  },
  squished: {
    smile: 0.4,
    happy: 0.85,
    eyeOpen: 0.3,
    mouthOpen: 0.25,
    blush: 1,
    tilt: 0,
    lean: 0,
    brow: [0.2, 0.5],
    arms: [1.7, 1.7],
  },
  stretched: {
    smile: 0.2,
    happy: 0,
    eyeOpen: 1.25,
    mouthOpen: 0.22,
    blush: 0.6,
    tilt: 0,
    lean: 0,
    brow: [0.8, 0],
    arms: [1.6, 1.6],
  },
};
