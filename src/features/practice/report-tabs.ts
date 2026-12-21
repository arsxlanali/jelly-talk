import { castIdSchema, castIds, type CastId } from "@/features/characters/cast";

/** Which character's reports to open: the address's `?with=` (untrusted), else Pip's, the free friend's. */
export function reportTabOf(asked: unknown): CastId {
  const id = castIdSchema.safeParse(asked);
  return id.success ? id.data : "pip";
}

/** The way a tab switch slides: toward a friend further along the row, or back toward the start. */
export type TabTurn = "tab-next" | "tab-back";

export function turnBetween(from: CastId, to: CastId): TabTurn {
  return castIds.indexOf(to) > castIds.indexOf(from) ? "tab-next" : "tab-back";
}

/** What each friend says at the top of their tab, in their own voice. */
export const reportLines: Record<CastId, string> = {
  pip: "Here’s what we fixed together. Say each one out loud again.",
  sterling: "Your answers, sharpened. Read them aloud before the real thing.",
  bloop: "I don’t keep score yet, so your rounds aren’t saved here. Come train your ear meanwhile.",
  miso: "Miso is still learning their lines. Café and hotel practice will show up here.",
};
