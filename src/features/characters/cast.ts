import { z } from "zod";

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
};

export const cast: Record<CharacterId, Character> = {
  pip: { id: "pip", name: "Pip", mode: "Everyday conversation", tier: "free" },
};
