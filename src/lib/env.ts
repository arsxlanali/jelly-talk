import "server-only";
import { z } from "zod";
import { POSTHOG_HOST } from "./analytics-events";

/**
 * Server environment, split by concern and validated on first use of each group.
 *
 * Lazy (not at import) so `next build` and CI run without production secrets. Split so a feature only
 * needs its own variables: the voice route must not fail because Stripe keys are not set yet.
 * A failure lists every missing name in the group at once.
 */
type Source = Record<string, string | undefined>;

export function parseEnv<Schema extends z.ZodType>(group: string, schema: Schema, source: Source) {
  const result = schema.safeParse(source);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Invalid or missing ${group} environment variables: ${names}. See .env.example.`);
  }
  return result.data;
}

function createEnv<Schema extends z.ZodType>(group: string, schema: Schema) {
  let cached: z.infer<Schema> | undefined;
  return (): z.infer<Schema> => (cached ??= parseEnv(group, schema, process.env));
}

export const voiceEnvSchema = z.object({
  GEMINI_API_KEY: z.string().min(1),
});

/**
 * Kill switch for minting voice tokens, separate from the key so a deployment with voice off needs no key.
 * Fails closed: unset means off. Until usage caps exist it is set only for Vercel Preview (behind Vercel
 * Authentication) and locally; production domains are public, so Production leaves it unset (ADR 0005).
 */
export const voiceSwitchSchema = z.object({
  VOICE_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
});

export const supabaseEnvSchema = z.object({
  // The bare project URL. The dashboard also shows ".../rest/v1/", which makes every auth call fail with
  // "Invalid path specified in request URL".
  NEXT_PUBLIC_SUPABASE_URL: z.url().refine((url) => new URL(url).pathname === "/", {
    message: "must be the bare project URL, like https://<ref>.supabase.co, without /rest/v1",
  }),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

export const stripeEnvSchema = z.object({
  STRIPE_SECRET_KEY: z.string().startsWith("sk_"),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_"),
});

export const guardEnvSchema = z.object({
  SPEND_CEILING_USD_DAILY: z.coerce.number().positive(),
  /** Salts the daily hash of a visitor's IP, so stored hashes can't be matched back to addresses. */
  IP_HASH_SALT: z.string().min(16),
});

/**
 * PostHog, for the one event the server sends (checkout_completed). Optional: no key means no analytics. The browser
 * reads the same two names in analytics.ts, because Next inlines them there.
 */
export const analyticsEnvSchema = z.object({
  NEXT_PUBLIC_POSTHOG_KEY: z.string().optional(),
  // Copied from .env.example without a value it is "", which means the default too.
  NEXT_PUBLIC_POSTHOG_HOST: z
    .union([z.literal("").transform(() => POSTHOG_HOST), z.url()])
    .default(POSTHOG_HOST),
});

/**
 * Where people write to have their data deleted, shown on /privacy. Not in the code, because the repository is
 * shared and an address in it can't be taken back.
 */
export const contactEnvSchema = z.object({
  CONTACT_EMAIL: z.union([z.literal("").transform(() => undefined), z.email()]).optional(),
});

export const voiceEnv = createEnv("voice", voiceEnvSchema);
export const voiceSwitch = createEnv("voice switch", voiceSwitchSchema);
export const supabaseEnv = createEnv("Supabase", supabaseEnvSchema);
export const stripeEnv = createEnv("Stripe", stripeEnvSchema);
export const guardEnv = createEnv("guard", guardEnvSchema);
export const analyticsEnv = createEnv("analytics", analyticsEnvSchema);
export const contactEnv = createEnv("contact", contactEnvSchema);

/** Canonical OAuth return origin; never derive authentication redirects from untrusted Host headers. */
export const authEnvSchema = z.object({
  APP_URL: z.url().refine((value) => {
    const url = new URL(value);
    return (
      url.pathname === "/" &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password &&
      (url.protocol === "https:" ||
        (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))
    );
  }),
});
export const authEnv = createEnv("authentication", authEnvSchema);
