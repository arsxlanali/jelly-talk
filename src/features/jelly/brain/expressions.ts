/** Moods a character holds for a while (set from outside: the call state, later the model's answer). */
export type Mood =
  | "neutral"
  | "happy"
  | "listening"
  | "thinking"
  | "talking"
  | "surprised"
  | "skeptical"
  | "encouraging"
  | "sad"
  | "grumpy";

/** Short reactions the brain plays over the mood (a poke, too many pokes), and the face it pulls while held. */
export type Reaction = "giggle" | "startled" | "stretched" | "ouch" | "annoyed" | "squished" | "hello";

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
  // Held for a whole screen (the landing's hello, a ready result), so the eyes stay open: `happy` narrows them, and
  // a squint that is a laugh for half a second reads as half asleep when it stays. `giggle` keeps the full squint.
  happy: {
    smile: 1,
    happy: 0.15,
    eyeOpen: 1.1,
    mouthOpen: 0.2,
    blush: 0.75,
    tilt: 0.12,
    lean: 0.05,
    brow: [0.35, 0.15],
    ears: [0.7, 0.7, 1.4],
  },
  // All ears, literally: both perked up, brows up and soft, leaning in.
  listening: {
    smile: 0.3,
    happy: 0,
    eyeOpen: 1.22,
    mouthOpen: 0,
    blush: 0.3,
    tilt: 0.16,
    lean: 0.28,
    brow: [0.45, 0.25],
    ears: [0.25, 0.25, 0.7],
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
    ears: [0.5, 1.5, 1.2],
  },
  // The face it talks with when nothing in its words sets a mood: warm and lively, never the blank resting face.
  talking: {
    smile: 0.6,
    happy: 0.2,
    eyeOpen: 1.08,
    mouthOpen: 0,
    blush: 0.4,
    tilt: 0.05,
    lean: 0.08,
    brow: [0.3, 0.1],
    ears: [0.55, 0.55, 1.2],
  },
  // "Hmm, really?": one brow up, eyes narrowed, mouth pulled flat, one ear cocked.
  skeptical: {
    smile: -0.15,
    happy: 0,
    eyeOpen: 0.72,
    mouthOpen: 0,
    blush: 0.3,
    tilt: -0.16,
    lean: -0.06,
    brow: [0.2, -0.2, 1],
    ears: [0.35, 1.3, 1],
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
    ears: [0.1, 0.1, 0.5],
  },
  encouraging: {
    smile: 0.8,
    happy: 0.1,
    eyeOpen: 1.05,
    mouthOpen: 0.1,
    blush: 0.55,
    tilt: 0.18,
    lean: 0.12,
    brow: [0.4, 0.2],
    ears: [0.6, 0.8, 1.3],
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
    ears: [1.9, 1.9, 1],
  },
  // Cross at something else (Bloop at a pair of words that keeps tricking you): brows hard down, cheeks puffed red,
  // a side-eye, ears pinned back. Held, unlike the annoyed poke.
  grumpy: {
    smile: -0.5,
    happy: 0,
    eyeOpen: 0.65,
    mouthOpen: 0,
    blush: 0.9,
    tilt: -0.12,
    lean: 0.1,
    gaze: [0.45, -0.1],
    brow: [-0.7, -1, 0.3],
    ears: [1.7, 1.7, 0.3],
  },
  // Picking up and hanging up: a big smile, a head tilt and both ears out wide. The mouth stays shut, because the
  // character starts talking straight away and its voice must be able to close it between words.
  hello: {
    smile: 1,
    happy: 0.9,
    eyeOpen: 1.1,
    mouthOpen: 0,
    blush: 0.8,
    tilt: 0.24,
    lean: 0.12,
    brow: [0.6, 0.2],
    ears: [0.9, 0.9, 1.5],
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
    ears: [0.8, 0.8, 1.6],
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
    ears: [0.15, 0.15, 0.5],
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
    ears: [1.5, 1.5, 0.6],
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
    ears: [1.6, 1.6, 0.35],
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
    ears: [1.3, 1.3, 1.2],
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
    ears: [0.3, 0.3, 0.6],
  },
};
