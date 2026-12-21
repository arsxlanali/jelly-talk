import { connection } from "next/server";
import { characterIdSchema } from "@/features/characters/cast";
import { logger } from "@/lib/logger";
import { rememberedFix } from "@/server/services/call-memory";
import { signedInVisitor } from "@/server/services/visitor";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

/**
 * The phrase a character will bring back into the learner's next call, for the line under their invite. Asking never
 * creates a user: a first-time visitor simply has nothing remembered. Memory is an extra, so a failure answers
 * "nothing" rather than an error the talk screen would have to show.
 */
export async function GET(request: Request) {
  await connection();
  const character = characterIdSchema.safeParse(new URL(request.url).searchParams.get("with"));
  if (!character.success) return json({ error: "invalid_character" }, 400);
  try {
    const visitor = await signedInVisitor();
    if (!visitor.ok) return json({ fix: null });
    return json({ fix: await rememberedFix(visitor.userId, character.data) });
  } catch {
    logger.error("call_memory_failed", { requestId: crypto.randomUUID(), character: character.data });
    return json({ fix: null });
  }
}
