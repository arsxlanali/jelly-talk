import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { googleIntentSchema, type GoogleIntent } from "@/features/auth/schema";
import { authEnv, supabaseEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { finishGoogle } from "@/server/services/account";

/** Supabase's reason when a guest picks a Google account that already belongs to someone's saved practice. */
const ALREADY_HAS_ACCOUNT = "identity_already_exists";

/** Where they land if nobody gets signed in: the choice to open the account they already have, or a plain retry. */
const withoutSession = (intent: GoogleIntent | undefined, params: URLSearchParams): string =>
  intent === "link" && params.get("error_code") === ALREADY_HAS_ACCOUNT
    ? "/practice?auth=existing"
    : "/practice?auth=failed";

/** Buffer SDK cookies so cancellation, conflict or a mismatched identity cannot replace the guest session. */
export async function GET(request: Request) {
  const requestId = crypto.randomUUID();
  const store = await cookies();
  const pendingIntent = googleIntentSchema.safeParse(store.get("google_auth_intent")?.value);
  const intent = pendingIntent.success ? pendingIntent.data : undefined;
  const params = new URL(request.url).searchParams;
  let destination = withoutSession(intent, params);
  try {
    const origin = new URL(authEnv().APP_URL).origin;
    const code = params.get("code");
    if (intent && code && code.length <= 4096 && !params.has("error")) {
      const env = supabaseEnv();
      const pending: { name: string; value: string; options: CookieOptions }[] = [];
      const jar = new Map(store.getAll().map(({ name, value }) => [name, value]));
      const client = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
        cookies: {
          getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
          setAll: (updates) => {
            for (const update of updates) {
              jar.set(update.name, update.value);
              pending.push(update);
            }
          },
        },
      });
      if (await finishGoogle(client, code, intent, params.get("sb_flow_id") ?? undefined)) {
        for (const update of pending) store.set(update.name, update.value, update.options);
        destination = "/practice";
      }
    }
    store.delete("google_auth_intent");
    return new Response(null, {
      status: 303,
      headers: { Location: new URL(destination, origin).href, "Cache-Control": "no-store" },
    });
  } catch {
    logger.error("google_callback_failed", { requestId });
    // A relative Location avoids trusting the request Host even when APP_URL is misconfigured.
    return new Response(null, {
      status: 303,
      headers: { Location: destination, "Cache-Control": "no-store" },
    });
  }
}
