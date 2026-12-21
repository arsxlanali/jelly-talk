import { connection } from "next/server";
import { logger } from "@/lib/logger";
import { readAccountStatus } from "@/server/services/account-status";

export async function GET() {
  await connection();
  try {
    const result = await readAccountStatus();
    if (result.ok)
      return Response.json(result.account, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    /* Return the same recoverable state for provider and environment failures. */
  }
  logger.error("account_status_failed", { requestId: crypto.randomUUID() });
  return Response.json(
    { error: "unavailable" },
    { status: 503, headers: { "Cache-Control": "private, no-store" } },
  );
}
