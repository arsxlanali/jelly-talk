import { describe, expect, it } from "vitest";
import { parseServerEnv } from "./env";

const valid = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  GEMINI_API_KEY: "gemini",
  STRIPE_SECRET_KEY: "sk_test_123",
  STRIPE_WEBHOOK_SECRET: "whsec_123",
  STRIPE_PRICE_PLUS_MONTHLY: "price_m",
  STRIPE_PRICE_PLUS_YEARLY: "price_y",
  SPEND_CEILING_USD_DAILY: "5",
};

describe("parseServerEnv", () => {
  it("accepts a complete environment and coerces numbers", () => {
    expect(parseServerEnv(valid).SPEND_CEILING_USD_DAILY).toBe(5);
  });

  it("names every missing variable in one error", () => {
    const { GEMINI_API_KEY: _gemini, STRIPE_SECRET_KEY: _stripe, ...partial } = valid;
    expect(() => parseServerEnv(partial)).toThrow(/GEMINI_API_KEY, STRIPE_SECRET_KEY/);
  });

  it("rejects a live-looking value in the wrong slot", () => {
    expect(() => parseServerEnv({ ...valid, STRIPE_WEBHOOK_SECRET: "sk_test_oops" })).toThrow(
      /STRIPE_WEBHOOK_SECRET/,
    );
  });
});
