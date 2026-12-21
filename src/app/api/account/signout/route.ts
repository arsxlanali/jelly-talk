import { logger } from "@/lib/logger";
import { signOutCurrentAccount } from "@/server/services/account";

const json = (body: unknown, status: number) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

/** A cross-site form or fetch must not be able to sign someone out. */
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({ error: "forbidden" }, 403);
  try {
    if (await signOutCurrentAccount()) return json({ status: "signed_out" }, 200);
  } catch {
    /* Keep the current header/session on failure. */
  }
  logger.error("account_signout_failed", { requestId: crypto.randomUUID() });
  return json({ error: "unavailable" }, 503);
}
