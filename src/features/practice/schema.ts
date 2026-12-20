import { z } from "zod";
import { castIdSchema } from "@/features/characters/cast";
import { fixSchema } from "@/features/feedback/schema";

export const historyCursorSchema = z.object({ at: z.iso.datetime({ offset: true }), id: z.uuid() });
export type HistoryCursor = z.infer<typeof historyCursorSchema>;
export const practiceEntrySchema = z.object({
  id: z.uuid(),
  characterId: castIdSchema,
  startedAt: z.iso.datetime({ offset: true }),
  status: z.enum(["ready", "too_short", "failed"]),
  fix: fixSchema.nullable(),
});
export type PracticeEntry = z.infer<typeof practiceEntrySchema>;
export const practiceHistorySchema = z.object({
  account: z.enum(["guest", "saved", "none"]),
  entries: z.array(practiceEntrySchema),
  next: historyCursorSchema.nullable(),
});
export type PracticeHistory = z.infer<typeof practiceHistorySchema>;
export type AccountState = { status: "idle" | "error"; message: string };
