import "server-only";
import type { HistoryCursor, PracticeHistory } from "@/features/practice/schema";
import { HISTORY_PAGE_SIZE, readPractice } from "@/server/db/practice";

/** History never sends the paid report or transcript; opening a report still checks current entitlements. */
export async function practiceHistory(
  userId: string,
  account: "guest" | "saved",
  cursor?: HistoryCursor,
  deps = { read: readPractice },
): Promise<{ ok: true; history: PracticeHistory } | { ok: false }> {
  const result = await deps.read(userId, cursor);
  if (!result.ok) return result;
  const rows = result.rows.slice(0, HISTORY_PAGE_SIZE);
  const last = rows.at(-1);
  return {
    ok: true,
    history: {
      account,
      entries: rows.map((row) => ({
        id: row.id,
        characterId: row.character_id,
        startedAt: row.started_at,
        status: row.feedback_status,
        fix: row.feedback?.fixes[0] ?? null,
      })),
      next: result.rows.length > HISTORY_PAGE_SIZE && last ? { at: last.started_at, id: last.id } : null,
    },
  };
}
