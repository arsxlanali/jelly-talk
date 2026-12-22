import { z } from "zod";
import { planOf } from "@/server/services/entitlements";
import { finishCall } from "@/server/services/call-feedback";
import { signedInVisitor } from "@/server/services/visitor";

/**
 * The longest call (Plus, 10 minutes) is a few thousand words. The transcript comes from the browser and is sent to a
 * paid model up to three times, so its total size is capped, not only its lines: 300 lines of 2000 characters would be
 * ~150k tokens a run.
 */
export const MAX_TRANSCRIPT_CHARS = 20_000;

const bodySchema = z.object({
  transcript: z
    .array(z.object({ speaker: z.enum(["user", "character"]), text: z.string().max(2000) }))
    .max(300)
    .refine((lines) => lines.reduce((sum, line) => sum + line.text.length, 0) <= MAX_TRANSCRIPT_CHARS),
});

const noStore = { "Cache-Control": "no-store" };
const json = (body: unknown, status: number) => Response.json(body, { status, headers: noStore });

/**
 * The call ended: store its transcript and write the feedback. Owner only, once per attempt (the claim in the
 * database); calling it again returns what is stored, so a retry after a dropped response is safe.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/sessions/[id]/finish">) {
  const requestId = crypto.randomUUID();
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return json({ error: "not_found" }, 404);

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid_request" }, 400);

  const visitor = await signedInVisitor();
  if (!visitor.ok) return json({ error: "not_found" }, 404);

  const finished = await finishCall({
    sessionId: id.data,
    userId: visitor.userId,
    transcript: parsed.data.transcript,
    requestId,
    fullReport: (await planOf(visitor.userId)) === "plus",
  });
  return finished.ok
    ? json(finished.result, 200)
    : json({ error: finished.reason }, finished.reason === "not_found" ? 404 : 503);
}
