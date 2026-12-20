import { historyCursorSchema } from "@/features/practice/schema";
import { isSavedAccount } from "@/server/services/account";
import { logger } from "@/lib/logger";
import { practiceHistory } from "@/server/services/practice";
import { sessionClient } from "@/server/services/visitor";

const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

export async function GET(request: Request) {
  const requestId = crypto.randomUUID();
  const params = new URL(request.url).searchParams;
  const cursor =
    params.has("at") || params.has("id")
      ? historyCursorSchema.safeParse({ at: params.get("at"), id: params.get("id") })
      : undefined;
  if (cursor && !cursor.success) return json({ error: "invalid_cursor" }, 400);
  try {
    const { data, error } = await (await sessionClient()).auth.getUser();
    if (error && error.name !== "AuthSessionMissingError") return json({ error: "unavailable" }, 503);
    if (!data.user) return json({ account: "none", entries: [], next: null });
    const result = await practiceHistory(
      data.user.id,
      isSavedAccount(data.user) ? "saved" : "guest",
      cursor?.data,
    );
    if (result.ok) return json(result.history);
  } catch {
    logger.error("practice_history_failed", { requestId });
    return json({ error: "unavailable" }, 503);
  }
  logger.error("practice_history_failed", { requestId });
  return json({ error: "unavailable" }, 503);
}
