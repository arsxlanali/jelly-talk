import { describe, expect, it } from "vitest";
import { guardEnvSchema, parseEnv, stripeEnvSchema, voiceEnvSchema } from "./env";

const stripe = {
  STRIPE_SECRET_KEY: "sk_test_123",
  STRIPE_WEBHOOK_SECRET: "whsec_123",
  STRIPE_PRICE_PLUS_MONTHLY: "price_m",
  STRIPE_PRICE_PLUS_YEARLY: "price_y",
};

describe("parseEnv", () => {
  it("validates one group without needing the others", () => {
    const voice = parseEnv("voice", voiceEnvSchema, {
      GEMINI_API_KEY: "gemini",
      VOICE_SPIKE_CODE: "long-enough-code",
    });
    expect(voice.GEMINI_API_KEY).toBe("gemini");
  });

  it("coerces numbers", () => {
    expect(parseEnv("guard", guardEnvSchema, { SPEND_CEILING_USD_DAILY: "5" }).SPEND_CEILING_USD_DAILY).toBe(
      5,
    );
  });

  it("names the group and every missing variable in one error", () => {
    const { STRIPE_SECRET_KEY: _key, STRIPE_PRICE_PLUS_YEARLY: _price, ...partial } = stripe;
    expect(() => parseEnv("Stripe", stripeEnvSchema, partial)).toThrow(
      /missing Stripe environment variables: STRIPE_SECRET_KEY, STRIPE_PRICE_PLUS_YEARLY/,
    );
  });

  it("rejects a value pasted into the wrong slot", () => {
    expect(() =>
      parseEnv("Stripe", stripeEnvSchema, { ...stripe, STRIPE_WEBHOOK_SECRET: "sk_test_oops" }),
    ).toThrow(/STRIPE_WEBHOOK_SECRET/);
  });

  it("rejects a guessable spike code", () => {
    expect(() =>
      parseEnv("voice", voiceEnvSchema, { GEMINI_API_KEY: "g", VOICE_SPIKE_CODE: "1234" }),
    ).toThrow(/VOICE_SPIKE_CODE/);
  });
});
