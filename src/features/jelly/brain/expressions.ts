/** Moods a character holds for a while (set from outside: the call state, later the model's answer). */
export type Mood = "neutral" | "happy" | "listening" | "thinking" | "surprised" | "encouraging";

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
};

export const expressions: Record<Mood | Reaction, Expression> = {
  neutral: { smile: 0.35, happy: 0, eyeOpen: 1, mouthOpen: 0, blush: 0.25, tilt: 0, lean: 0 },
  happy: { smile: 1, happy: 1, eyeOpen: 1, mouthOpen: 0.2, blush: 0.75, tilt: 0.12, lean: 0.05 },
  // Engineer feedback after the first real call: the call poses were "too subtle", so they are big on purpose.
  listening: { smile: 0.3, happy: 0, eyeOpen: 1.22, mouthOpen: 0, blush: 0.3, tilt: 0.16, lean: 0.28 },
  thinking: {
    smile: 0,
    happy: 0,
    eyeOpen: 0.7,
    mouthOpen: 0,
    blush: 0.15,
    tilt: -0.2,
    lean: -0.1,
    gaze: [0.8, 0.85],
  },
  surprised: { smile: 0, happy: 0, eyeOpen: 1.5, mouthOpen: 0.5, blush: 0.4, tilt: -0.06, lean: -0.2 },
  encouraging: { smile: 0.8, happy: 0.6, eyeOpen: 1.05, mouthOpen: 0.1, blush: 0.55, tilt: 0.18, lean: 0.12 },
  giggle: { smile: 1, happy: 1, eyeOpen: 1, mouthOpen: 0.38, blush: 0.9, tilt: 0, lean: 0 },
  startled: { smile: -0.25, happy: 0, eyeOpen: 1.4, mouthOpen: 0.3, blush: 0.5, tilt: 0, lean: -0.12 },
  // A hard hit: eyes squeezed shut, then a glare straight at whoever did it (a double take, Maximus-style).
  ouch: { smile: -0.45, happy: 0, eyeOpen: 0.04, mouthOpen: 0.4, blush: 0.95, tilt: 0, lean: -0.18 },
  annoyed: {
    smile: -0.35,
    happy: 0,
    eyeOpen: 0.5,
    mouthOpen: 0,
    blush: 0.65,
    tilt: -0.1,
    lean: 0.08,
    gaze: [0, 0],
  },
  squished: { smile: 0.4, happy: 0.85, eyeOpen: 0.3, mouthOpen: 0.25, blush: 1, tilt: 0, lean: 0 },
  stretched: { smile: 0.2, happy: 0, eyeOpen: 1.25, mouthOpen: 0.22, blush: 0.6, tilt: 0, lean: 0 },
};
