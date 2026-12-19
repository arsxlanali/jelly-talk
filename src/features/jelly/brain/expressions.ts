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
  /** Ears, radians out from straight up: each base, and how far the tips bend over (EARS_REST at rest). */
  ears?: readonly [left: number, right: number, bend: number];
};

/**
 * The faces. Engineer feedback after the first real call: the call poses were "too subtle", so they are big on
 * purpose. Brows and ears carry most of the feeling at phone size, where the mouth is a few pixels wide.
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
    ears: [0.35, 0.35, 0.35],
  },
  // All ears, literally: both straight up and stiff, brows up and soft, leaning in.
  listening: {
    smile: 0.3,
    happy: 0,
    eyeOpen: 1.22,
    mouthOpen: 0,
    blush: 0.3,
    tilt: 0.16,
    lean: 0.28,
    brow: [0.45, 0.25],
    ears: [0.1, 0.1, 0.1],
  },
  // "Hmm": one brow up, one ear up and one flopped over, eyes up and away.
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
    ears: [0.3, 1.25, 0.7],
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
    ears: [0.02, 0.02, 0],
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
    ears: [0.3, 0.45, 0.35],
  },
  // Deflated: worried brows that pull the lids down at the outer corners, eyes on the floor, ears hanging.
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
    ears: [1.75, 1.75, 0.9],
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
    ears: [0.4, 0.4, 0.55],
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
    ears: [0.05, 0.05, 0.05],
  },
  // A hard hit: eyes squeezed shut in pain, ears flattened; then a glare, ears pinned back like a cross cat.
  ouch: {
    smile: -0.45,
    happy: 0,
    eyeOpen: 0.04,
    mouthOpen: 0.4,
    blush: 0.95,
    tilt: 0,
    lean: -0.18,
    brow: [-0.2, 0.7],
    ears: [1.3, 1.3, 0.4],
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
    ears: [1.45, 1.45, 0.15],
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
    ears: [1.1, 1.1, 0.6],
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
    ears: [0.1, 0.1, 0.1],
  },
};
