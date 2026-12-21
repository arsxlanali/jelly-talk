import { describe, expect, it } from "vitest";
import {
  analyticsEnvSchema,
  guardEnvSchema,
  parseEnv,
  stripeEnvSchema,
  supabaseEnvSchema,
  voiceEnvSchema,
  voiceSwitchSchema,
} from "./env";

const stripe = {
  STRIPE_SECRET_KEY: "sk_test_123",
  STRIPE_WEBHOOK_SECRET: "whsec_123",
};

describe("parseEnv", () => {
  it("validates one group without needing the others", () => {
    const voice = parseEnv("voice", voiceEnvSchema, { GEMINI_API_KEY: "gemini" });
    expect(voice.GEMINI_API_KEY).toBe("gemini");
  });

  it("coerces numbers", () => {
    const guard = parseEnv("guard", guardEnvSchema, {
      SPEND_CEILING_USD_DAILY: "5",
      IP_HASH_SALT: "a-salt-of-enough-length",
    });
    expect(guard.SPEND_CEILING_USD_DAILY).toBe(5);
  });

  it("takes the bare Supabase URL and refuses the /rest/v1 one the dashboard also shows", () => {
    const keys = {
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_x",
      SUPABASE_SERVICE_ROLE_KEY: "sb_secret_x",
    };
    const bare = { ...keys, NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co" };
    expect(parseEnv("Supabase", supabaseEnvSchema, bare).NEXT_PUBLIC_SUPABASE_URL).toBe(
      "https://abcd.supabase.co",
    );
    const rest = { ...keys, NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co/rest/v1/" };
    expect(() => parseEnv("Supabase", supabaseEnvSchema, rest)).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("refuses a short IP salt, which would make the stored hashes guessable", () => {
    expect(() =>
      parseEnv("guard", guardEnvSchema, { SPEND_CEILING_USD_DAILY: "5", IP_HASH_SALT: "short" }),
    ).toThrow(/IP_HASH_SALT/);
  });

  it("names the group and every missing variable in one error", () => {
    const { STRIPE_SECRET_KEY: _key, STRIPE_WEBHOOK_SECRET: _secret, ...partial } = stripe;
    expect(() => parseEnv("Stripe", stripeEnvSchema, partial)).toThrow(
      /missing Stripe environment variables: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET/,
    );
  });

  it("rejects a value pasted into the wrong slot", () => {
    expect(() =>
      parseEnv("Stripe", stripeEnvSchema, { ...stripe, STRIPE_WEBHOOK_SECRET: "sk_test_oops" }),
    ).toThrow(/STRIPE_WEBHOOK_SECRET/);
  });

  it("keeps voice off unless VOICE_ENABLED is exactly true", () => {
    const enabled = (value?: string) =>
      parseEnv("voice switch", voiceSwitchSchema, { VOICE_ENABLED: value }).VOICE_ENABLED;
    expect(enabled(undefined)).toBe(false);
    expect(enabled("false")).toBe(false);
    expect(enabled("true")).toBe(true);
    // A typo must fail loudly at first use, not silently leave voice on or off.
    expect(() => enabled("yes")).toThrow(/VOICE_ENABLED/);
  });

  it("needs no PostHog variables, and falls back to the US host", () => {
    const host = (value?: string) =>
      parseEnv("analytics", analyticsEnvSchema, { NEXT_PUBLIC_POSTHOG_HOST: value }).NEXT_PUBLIC_POSTHOG_HOST;
    expect(host(undefined)).toBe("https://us.i.posthog.com");
    expect(host("")).toBe("https://us.i.posthog.com");
    expect(host("https://eu.i.posthog.com")).toBe("https://eu.i.posthog.com");
  });
});
