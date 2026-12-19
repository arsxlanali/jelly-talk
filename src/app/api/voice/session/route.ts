import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { characterIdSchema } from "@/features/characters/cast";
import { voiceEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { mintVoiceToken } from "@/server/services/voice-session";

const bodySchema = z.object({ character: characterIdSchema, code: z.string().min(1).max(200) });

const noStore = { "Cache-Control": "no-store" };
const json = (body: unknown, status: number) => Response.json(body, { status, headers: noStore });

// Hash both sides so the comparison is constant-time regardless of input length.
const digest = (value: string) => createHash("sha256").update(value).digest();
const codeMatches = (given: string) => timingSafeEqual(digest(given), digest(voiceEnv().VOICE_SPIKE_CODE));

/** Mints a single-use Gemini Live token for one call. Gated by VOICE_SPIKE_CODE until usage caps exist. */
export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid_request" }, 400);

  if (!codeMatches(parsed.data.code)) {
    logger.warn("voice_code_rejected", { requestId });
    return json({ error: "invalid_code" }, 401);
  }

  const session = await mintVoiceToken(parsed.data.character, { requestId });
  if (!session.ok) return json({ error: session.reason }, 503);

  const { ok: _ok, ...body } = session;
  return json(body, 200);
}
