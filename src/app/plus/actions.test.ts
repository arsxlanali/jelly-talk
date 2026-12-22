import { beforeEach, describe, expect, it, vi } from "vitest";

const startCheckout = vi.hoisted(() => vi.fn());
// A forged Host must never reach Stripe's return URLs: only APP_URL does.
vi.mock("next/headers", () => ({
  headers: () => Promise.resolve(new Headers({ host: "evil.test", "x-forwarded-host": "evil.test" })),
}));
vi.stubEnv("APP_URL", "https://jelly.test");
// The real redirect() throws to leave the action; the address is all these tests need.
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));
vi.mock("@/server/services/billing-portal", () => ({ openBillingPortal: vi.fn() }));
vi.mock("@/server/services/checkout", () => ({ startCheckout }));
vi.mock("@/server/services/visitor", () => ({
  currentVisitor: () => Promise.resolve({ ok: true, userId: "user" }),
}));

import { checkout } from "./actions";

const analyticsId = "0197b2c4-5d6e-7f80-9a1b-2c3d4e5f6a7b";

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

describe("the checkout action", () => {
  beforeEach(() => startCheckout.mockReset().mockResolvedValue({ ok: true, url: "https://stripe.test/pay" }));

  it("hands the browser's analytics id to checkout", async () => {
    await expect(checkout(form({ plan: "yearly", analytics_id: analyticsId }))).rejects.toThrow(
      "redirect https://stripe.test/pay",
    );
    expect(startCheckout).toHaveBeenCalledWith(expect.objectContaining({ plan: "yearly", analyticsId }));
  });

  it("sends Stripe back to APP_URL, whatever Host the request claims", async () => {
    await expect(checkout(form({ plan: "yearly" }))).rejects.toThrow("redirect https://stripe.test/pay");
    expect(startCheckout).toHaveBeenCalledWith(expect.objectContaining({ origin: "https://jelly.test" }));
  });

  it.each([
    ["missing", { plan: "yearly" }],
    ["empty", { plan: "yearly", analytics_id: "" }],
    ["an email", { plan: "yearly", analytics_id: "someone@example.com" }],
    ["far too long", { plan: "yearly", analytics_id: "a".repeat(5000) }],
  ])("drops an id that is %s and still opens checkout", async (_, fields) => {
    await expect(checkout(form(fields))).rejects.toThrow("redirect https://stripe.test/pay");
    expect(startCheckout).toHaveBeenCalledWith(expect.objectContaining({ analyticsId: undefined }));
  });

  it.each([
    ["bloop", "bloop"],
    ["pip", "sterling"],
    ["&error=1", "sterling"],
  ])("takes the friend %s from the form as %s", async (sent, friend) => {
    await expect(checkout(form({ plan: "yearly", friend: sent }))).rejects.toThrow("redirect");
    expect(startCheckout).toHaveBeenCalledWith(expect.objectContaining({ friend }));
  });

  it.each([
    ["already_plus", "/plus/welcome?friend=bloop"],
    ["unavailable", "/plus?error=checkout&friend=bloop"],
  ])("keeps the friend when checkout is %s", async (reason, address) => {
    startCheckout.mockResolvedValue({ ok: false, reason });
    await expect(checkout(form({ plan: "yearly", friend: "bloop" }))).rejects.toThrow(`redirect ${address}`);
  });
});
