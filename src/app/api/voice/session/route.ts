import { z } from "zod";
import { characterIdSchema } from "@/features/characters/cast";
import { voiceSwitch } from "@/lib/env";
import { logger } from "@/lib/logger";
import { clientIp, startVoiceCall, type CallStart } from "@/server/services/voice-call";
import { planOf } from "@/server/services/entitlements";
import { currentVisitor } from "@/server/services/visitor";

const bodySchema = z.object({ character: characterIdSchema });

const noStore = { "Cache-Control": "no-store" };
const json = (body: unknown, status: number) => Response.json(body, { status, headers: noStore });

type Refused = Extract<CallStart, { ok: false }>["reason"];
/** Limits the visitor hit are 429; the site being out of budget or a dependency being down is 503. */
const statusOf: Record<Refused, number> = {
  cap_reached: 429,
  ip_limited: 429,
  not_entitled: 403,
  spend_ceiling: 503,
  unavailable: 503,
};

/**
 * Starts one voice call: a single-use Gemini Live token for the seconds the usage guards granted (ADR 0005).
 * VOICE_ENABLED stays the kill switch in front of everything.
 */
export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  if (!voiceSwitch().VOICE_ENABLED) {
    logger.info("voice_token_refused", { requestId, reason: "voice_disabled" });
    return json({ error: "voice_disabled" }, 503);
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid_request" }, 400);

  const visitor = await currentVisitor();
  if (!visitor.ok) {
    logger.error("voice_visitor_failed", { requestId, cause: visitor.cause });
    return json({ error: "unavailable" }, 503);
  }

  const start = await startVoiceCall({
    character: parsed.data.character,
    userId: visitor.userId,
    plan: await planOf(visitor.userId),
    ip: clientIp(request.headers),
    requestId,
  });
  return start.ok ? json(start.grant, 200) : json({ error: start.reason }, statusOf[start.reason]);
}
