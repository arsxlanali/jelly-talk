import "server-only";
import { z } from "zod";
import type { HistoryCursor } from "@/features/practice/schema";
import { castIdSchema } from "@/features/characters/cast";
import { callFeedbackSchema } from "@/features/feedback/schema";
import { serviceClient } from "./client";

export const HISTORY_PAGE_SIZE = 20;
const storedPracticeSchema = z.array(
  z.object({
    id: z.uuid(),
    character_id: castIdSchema,
    started_at: z.iso.datetime({ offset: true }),
    feedback_status: z.enum(["ready", "too_short", "failed"]),
    feedback: callFeedbackSchema.nullable(),
  }),
);

/** The extra row tells us whether another page exists; every query is scoped to the verified owner. */
export async function readPractice(userId: string, cursor?: HistoryCursor) {
  let query = serviceClient()
    .from("sessions")
    .select("id, character_id, started_at, feedback_status, feedback")
    .eq("user_id", userId)
    .in("feedback_status", ["ready", "too_short", "failed"])
    .order("started_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(HISTORY_PAGE_SIZE + 1);
  if (cursor)
    query = query.or(`started_at.lt.${cursor.at},and(started_at.eq.${cursor.at},id.lt.${cursor.id})`);
  const { data, error } = await query;
  if (error) return { ok: false as const };
  const parsed = storedPracticeSchema.safeParse(data);
  return parsed.success ? { ok: true as const, rows: parsed.data } : { ok: false as const };
}
