import { z } from "zod";
import { castIdSchema, characterIdSchema } from "@/features/characters/cast";
import { ROLE_MAX_CHARS } from "@/features/characters/interview";
import { fixSchema } from "@/features/feedback/schema";

export const historyCursorSchema = z.object({ at: z.iso.datetime({ offset: true }), id: z.uuid() });
export type HistoryCursor = z.infer<typeof historyCursorSchema>;
export const practiceEntrySchema = z.object({
  id: z.uuid(),
  characterId: castIdSchema,
  startedAt: z.iso.datetime({ offset: true }),
  status: z.enum(["ready", "too_short", "failed"]),
  fix: fixSchema.nullable(),
  /** The job a Sterling interview was for; null for every other character and for interviews before roles were kept. */
  role: z.string().max(ROLE_MAX_CHARS).nullable(),
});
export type PracticeEntry = z.infer<typeof practiceEntrySchema>;
export const practiceHistorySchema = z.object({
  account: z.enum(["guest", "saved", "none"]),
  entries: z.array(practiceEntrySchema),
  next: historyCursorSchema.nullable(),
});
export type PracticeHistory = z.infer<typeof practiceHistorySchema>;
/** One niche of the history: only a character someone can actually call. */
export const practiceFilterSchema = characterIdSchema;
export type PracticeQuery = { cursor?: HistoryCursor; character?: z.infer<typeof practiceFilterSchema> };
export type { AccountState } from "@/features/auth/schema";
