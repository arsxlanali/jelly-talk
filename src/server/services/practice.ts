import "server-only";
import { ROLE_MAX_CHARS } from "@/features/characters/interview";
import type { PracticeHistory, PracticeQuery } from "@/features/practice/schema";
import { HISTORY_PAGE_SIZE, readPractice } from "@/server/db/practice";

/** History never sends the paid report or transcript; opening a report still checks current entitlements. */
export async function practiceHistory(
  userId: string,
  account: "guest" | "saved",
  query: PracticeQuery = {},
  deps = { read: readPractice },
): Promise<{ ok: true; history: PracticeHistory } | { ok: false }> {
  const result = await deps.read(userId, query);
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
        role: row.character_id === "sterling" && row.role ? row.role.slice(0, ROLE_MAX_CHARS) : null,
      })),
      next: result.rows.length > HISTORY_PAGE_SIZE && last ? { at: last.started_at, id: last.id } : null,
    },
  };
}
