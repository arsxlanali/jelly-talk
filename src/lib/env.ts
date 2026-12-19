import "server-only";
import { z } from "zod";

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
  // Shared code that gates the voice route until real usage caps exist (roadmap slices 5 and 9).
  VOICE_SPIKE_CODE: z.string().min(12),
});

export const supabaseEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

export const stripeEnvSchema = z.object({
  STRIPE_SECRET_KEY: z.string().startsWith("sk_"),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_"),
  STRIPE_PRICE_PLUS_MONTHLY: z.string().startsWith("price_"),
  STRIPE_PRICE_PLUS_YEARLY: z.string().startsWith("price_"),
});

export const guardEnvSchema = z.object({
  SPEND_CEILING_USD_DAILY: z.coerce.number().positive(),
});

export const voiceEnv = createEnv("voice", voiceEnvSchema);
export const supabaseEnv = createEnv("Supabase", supabaseEnvSchema);
export const stripeEnv = createEnv("Stripe", stripeEnvSchema);
export const guardEnv = createEnv("guard", guardEnvSchema);
