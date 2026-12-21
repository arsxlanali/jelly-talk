import { describe, expect, it, vi } from "vitest";
import { openBillingPortal } from "./billing-portal";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/logger", () => ({ logger: { info: vi.fn(), error: vi.fn() } }));
vi.mock("@/server/db/subscriptions", () => ({ readStripeCustomer: vi.fn() }));
vi.mock("./stripe-client", () => ({ stripeClient: vi.fn() }));

const owner = { userId: "user-1", origin: "https://jelly.test", requestId: "req-1" };

describe("openBillingPortal", () => {
  it("opens the portal for the visitor's own customer and returns to the paywall", async () => {
    const create = vi.fn().mockResolvedValue("https://billing.stripe.com/p/session/abc");
    const customer = vi.fn().mockResolvedValue({ ok: true, customerId: "cus_123" });

    expect(await openBillingPortal(owner, { customer, create })).toEqual({
      ok: true,
      url: "https://billing.stripe.com/p/session/abc",
    });
    expect(customer).toHaveBeenCalledWith("user-1");
    expect(create).toHaveBeenCalledWith("cus_123", "https://jelly.test/plus");
  });

  it("never calls Stripe for a visitor who never subscribed", async () => {
    const create = vi.fn();
    const customer = vi.fn().mockResolvedValue({ ok: true, customerId: null });

    expect(await openBillingPortal(owner, { customer, create })).toEqual({
      ok: false,
      reason: "not_subscribed",
    });
    expect(create).not.toHaveBeenCalled();
  });

  it("says unavailable when the database or Stripe fails", async () => {
    const down = vi.fn().mockResolvedValue({ ok: false, reason: "database_unavailable", cause: "timeout" });
    expect(await openBillingPortal(owner, { customer: down, create: vi.fn() })).toEqual({
      ok: false,
      reason: "unavailable",
    });

    const customer = vi.fn().mockResolvedValue({ ok: true, customerId: "cus_123" });
    const create = vi.fn().mockRejectedValue(new Error("No configuration provided"));
    expect(await openBillingPortal(owner, { customer, create })).toEqual({
      ok: false,
      reason: "unavailable",
    });
  });
});
