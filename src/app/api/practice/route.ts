import { historyCursorSchema, practiceFilterSchema, type PracticeQuery } from "@/features/practice/schema";
import { isSavedAccount } from "@/server/services/account";
import { logger } from "@/lib/logger";
import { practiceHistory } from "@/server/services/practice";
import { sessionClient } from "@/server/services/visitor";

const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

/** The page cursor and the niche, each optional; a present but malformed one is refused, never ignored. */
function parseQuery(
  params: URLSearchParams,
): { ok: true; query: PracticeQuery } | { ok: false; error: string } {
  const cursor =
    params.has("at") || params.has("id")
      ? historyCursorSchema.safeParse({ at: params.get("at"), id: params.get("id") })
      : undefined;
  if (cursor && !cursor.success) return { ok: false, error: "invalid_cursor" };
  const character = params.has("character")
    ? practiceFilterSchema.safeParse(params.get("character"))
    : undefined;
  if (character && !character.success) return { ok: false, error: "invalid_character" };
  return { ok: true, query: { cursor: cursor?.data, character: character?.data } };
}

export async function GET(request: Request) {
  const requestId = crypto.randomUUID();
  const parsed = parseQuery(new URL(request.url).searchParams);
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  try {
    const { data, error } = await (await sessionClient()).auth.getUser();
    if (error && error.name !== "AuthSessionMissingError") return json({ error: "unavailable" }, 503);
    if (!data.user) return json({ account: "none", entries: [], next: null });
    const account = isSavedAccount(data.user) ? "saved" : "guest";
    const result = await practiceHistory(data.user.id, account, parsed.query);
    if (result.ok) return json(result.history);
  } catch {
    logger.error("practice_history_failed", { requestId });
    return json({ error: "unavailable" }, 503);
  }
  logger.error("practice_history_failed", { requestId });
  return json({ error: "unavailable" }, 503);
}
