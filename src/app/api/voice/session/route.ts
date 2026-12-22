import { z } from "zod";
import { interviewRequestSchema } from "@/features/characters/interview";
import { pipTopicSchema } from "@/features/characters/pip-topics";
import { travelSceneSchema } from "@/features/characters/travel-scenes";
import { voiceSwitch } from "@/lib/env";
import { logger } from "@/lib/logger";
import { clientIp, ipMayStartCall, startVoiceCall, type CallStart } from "@/server/services/voice-call";
import { planOf } from "@/server/services/entitlements";
import { currentVisitor } from "@/server/services/visitor";

/**
 * Sterling's calls are interviews, so they come with the role and level; Pip's may name a topic from a fixed list;
 * Miso's are a scene, by id only, so nothing the learner types reaches his instructions.
 */
const bodySchema = z.discriminatedUnion("character", [
  z.object({ character: z.literal("pip"), topic: pipTopicSchema.optional() }).strict(),
  z.object({ character: z.literal("sterling"), interview: interviewRequestSchema }).strict(),
  z.object({ character: z.literal("miso"), scene: travelSceneSchema }).strict(),
]);

const noStore = { "Cache-Control": "no-store" };
const json = (body: unknown, status: number) => Response.json(body, { status, headers: noStore });

type Refused = Extract<CallStart, { ok: false }>["reason"];
/** Limits the visitor hit are 429; the site being out of budget or a dependency being down is 503. */
const statusOf: Record<Refused, number> = {
  month_cap_reached: 429,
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

  // An address out of calls today gets no new anonymous user either: the call would be refused anyway.
  const ip = clientIp(request.headers);
  const visitor = await currentVisitor(() => ipMayStartCall(ip));
  if (!visitor.ok) {
    if ("refused" in visitor) {
      logger.info("voice_call_refused", { requestId, reason: "ip_limited" });
      return json({ error: "ip_limited" }, statusOf.ip_limited);
    }
    logger.error("voice_visitor_failed", { requestId, cause: visitor.cause });
    return json({ error: "unavailable" }, 503);
  }

  const start = await startVoiceCall({
    ...parsed.data,
    userId: visitor.userId,
    plan: await planOf(visitor.userId),
    ip,
    requestId,
  });
  return start.ok ? json(start.grant, 200) : json({ error: start.reason }, statusOf[start.reason]);
}
