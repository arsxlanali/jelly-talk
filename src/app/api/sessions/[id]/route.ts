import { z } from "zod";
import { logger } from "@/lib/logger";
import { planOf } from "@/server/services/entitlements";
import { getCallResult } from "@/server/services/call-feedback";
import { signedInVisitor } from "@/server/services/visitor";

const noStore = { "Cache-Control": "no-store" };
const json = (body: unknown, status: number) => Response.json(body, { status, headers: noStore });

/** The owner's result for one call: what the result screen shows, and polls while the feedback is being written. */
export async function GET(_request: Request, ctx: RouteContext<"/api/sessions/[id]">) {
  const requestId = crypto.randomUUID();
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return json({ error: "not_found" }, 404);

  const visitor = await signedInVisitor();
  if (!visitor.ok) return json({ error: "not_found" }, 404);

  const lookup = await getCallResult(id.data, visitor.userId, (await planOf(visitor.userId)) === "plus");
  if (lookup.ok) return json(lookup.result, 200);
  if (lookup.reason === "unavailable") logger.error("call_result_failed", { requestId });
  return json({ error: lookup.reason }, lookup.reason === "not_found" ? 404 : 503);
}
