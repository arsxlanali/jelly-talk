import { z } from "zod";
import { characterIdSchema } from "@/features/characters/cast";
import { voiceSwitch } from "@/lib/env";
import { logger } from "@/lib/logger";
import { mintVoiceToken } from "@/server/services/voice-session";

const bodySchema = z.object({ character: characterIdSchema });

const noStore = { "Cache-Control": "no-store" };
const json = (body: unknown, status: number) => Response.json(body, { status, headers: noStore });

/**
 * Mints a single-use Gemini Live token for one call. Until usage caps exist, VOICE_ENABLED keeps it off on public
 * deployments; previews are protected by Vercel Authentication (ADR 0005).
 */
export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  if (!voiceSwitch().VOICE_ENABLED) {
    logger.info("voice_token_refused", { requestId, reason: "voice_disabled" });
    return json({ error: "voice_disabled" }, 503);
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid_request" }, 400);

  const session = await mintVoiceToken(parsed.data.character, { requestId });
  if (!session.ok) return json({ error: session.reason }, 503);

  const { ok: _ok, ...body } = session;
  return json(body, 200);
}
