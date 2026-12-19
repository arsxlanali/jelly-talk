import { z } from "zod";
import type { CharacterLook } from "@/features/jelly/look";

/**
 * The cast: single source of truth for who the characters are. Safe for the browser: the voice prompts live in
 * src/server/services/character-prompts.ts so they never ship to the client. Sterling, Bloop and Miso join here in
 * later slices (docs/implementation-plan.md); only Pip is playable in the voice spike.
 */
export const characterIdSchema = z.enum(["pip"]);
export type CharacterId = z.infer<typeof characterIdSchema>;

export type Character = {
  id: CharacterId;
  name: string;
  mode: string;
  tier: "free" | "plus";
  look: CharacterLook;
};

/**
 * Pip: a squat peach gummy on stubby feet, with two long floppy ears that do most of its acting (perked when it
 * listens, pinned back when cross, drooping when sad, flopping after every hop).
 */
const pipLook: CharacterLook = {
  parts: [
    { shape: "roundCone", at: [0, -0.24, 0], bottomRadius: 0.58, topRadius: 0.46, height: 0.28, blend: 0 },
    { shape: "sphere", at: [-0.27, -0.72, 0.2], radius: 0.14, blend: 0.07 },
    { shape: "sphere", at: [0.27, -0.72, 0.2], radius: 0.14, blend: 0.07 },
  ],
  floorY: -0.82,
  // Tall enough to take in the ears: touching one flicks it.
  hitArea: { x: 0, y: -0.02, radiusX: 0.72, radiusY: 0.95 },
  colors: {
    light: "#ffd0b8",
    base: "#ff9a70",
    deep: "#e0582b",
    ink: "#4a1e12",
    blush: "#f2704f",
    mouth: "#8a2f1d",
  },
  face: {
    eyeSpacing: 0.21,
    eyeY: -0.1,
    eyeWidth: 0.075,
    eyeHeight: 0.1,
    eyeDepth: 0.53,
    mouthY: -0.33,
    mouthWidth: 0.15,
  },
  ears: { root: [0.24, 0.34], length: 0.64, radius: 0.135 },
  density: 1.5,
  personality: {
    springiness: 1,
    wobble: 1,
    breathSeconds: 3.2,
    blinkEvery: [2.2, 5.5],
    hop: 1,
    energy: 1,
  },
  // Every outline runs clockwise, so where ears and feet overlap the body they add up instead of punching holes.
  posterPath:
    "M65 38 C84 38 97 56 97 76 C97 96 83 109 65 109 C47 109 33 96 33 76 C33 56 46 38 65 38 Z " +
    "M72 46 C74 34 84 24 98 19 C106 17 107 26 100 30 C92 35 88 40 84 48 Z " +
    "M46 48 C42 40 38 35 30 30 C23 26 24 17 32 19 C46 24 56 34 58 46 Z " +
    "M43 104 a8 8 0 1 1 16 0 a8 8 0 1 1 -16 0 Z M71 104 a8 8 0 1 1 16 0 a8 8 0 1 1 -16 0 Z",
};

export const cast: Record<CharacterId, Character> = {
  pip: { id: "pip", name: "Pip", mode: "Everyday conversation", tier: "free", look: pipLook },
};
