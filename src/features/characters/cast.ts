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

/** Pip: a round drop of peach jelly, soft and bouncy. */
const pipLook: CharacterLook = {
  parts: [{ shape: "roundCone", at: [0, -0.2, 0], bottomRadius: 0.62, topRadius: 0.07, height: 1, blend: 0 }],
  floorY: -0.82,
  hitArea: { x: 0, y: -0.05, radiusX: 0.68, radiusY: 0.9 },
  colors: {
    light: "#ffd0b8",
    base: "#ff9a70",
    deep: "#e0582b",
    ink: "#4a1e12",
    blush: "#f2704f",
    mouth: "#8a2f1d",
  },
  face: {
    eyeSpacing: 0.2,
    eyeY: -0.08,
    eyeWidth: 0.07,
    eyeHeight: 0.095,
    eyeDepth: 0.56,
    mouthY: -0.32,
    mouthWidth: 0.15,
  },
  arms: { shoulder: [0.48, -0.24, 0.12], length: 0.32, radius: 0.095 },
  density: 1.5,
  personality: {
    springiness: 1,
    wobble: 1,
    breathSeconds: 3.2,
    blinkEvery: [2.2, 5.5],
    hop: 1,
    energy: 1,
  },
  posterPath: "M65 17 C73 35 99 53 99 76 A34 34 0 0 1 31 76 C31 53 57 35 65 17 Z",
};

export const cast: Record<CharacterId, Character> = {
  pip: { id: "pip", name: "Pip", mode: "Everyday conversation", tier: "free", look: pipLook },
};
