import { beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.hoisted(() => vi.fn());
const customer = vi.hoisted(() => vi.fn());
vi.mock("@/server/db/subscriptions", () => ({ readStripeCustomer: customer }));
vi.mock("./stripe-client", () => ({ stripeClient: () => ({ checkout: { sessions: { create } } }) }));
vi.mock("./entitlements", () => ({ planOf: () => Promise.resolve("free") }));

import { startCheckout } from "./checkout";

const buyer = {
  userId: "user",
  plan: "yearly",
  friend: "bloop",
  origin: "https://jelly.test",
  requestId: "r1",
} as const;
const analyticsId = "0197b2c4-5d6e-7f80-9a1b-2c3d4e5f6a7b";

/** The metadata Stripe copies onto the subscription, which is where the webhook reads it. */
const withMetadata = (metadata: object): unknown =>
  expect.objectContaining({ subscription_data: expect.objectContaining({ metadata }) as unknown });

describe("startCheckout", () => {
  beforeEach(() => {
    create.mockReset().mockResolvedValue({ url: "https://checkout.stripe.test/pay" });
    customer.mockReset().mockResolvedValue({ ok: true, customerId: null });
    vi.spyOn(console, "log").mockImplementation(() => undefined);
  });

  it("puts the analytics id on the subscription, next to its owner and plan", async () => {
    expect(await startCheckout({ ...buyer, analyticsId })).toMatchObject({ ok: true });
    expect(create).toHaveBeenCalledWith(
      withMetadata({ user_id: "user", plan: "yearly", analytics_id: analyticsId }),
    );
  });

  it("leaves it out when there is none", async () => {
    expect(await startCheckout(buyer)).toMatchObject({ ok: true });
    expect(create).toHaveBeenCalledWith(withMetadata({ user_id: "user", plan: "yearly" }));
  });

  it("brings the visitor back to the friend they came for, whether they paid or not", async () => {
    await startCheckout(buyer);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        success_url: "https://jelly.test/plus/welcome?friend=bloop",
        cancel_url: "https://jelly.test/plus?cancelled=1&friend=bloop",
      }),
    );
  });

  it("gives a first subscription the free trial, as a new Stripe customer", async () => {
    await startCheckout(buyer);
    const session = create.mock.calls[0]?.[0] as { customer?: string; subscription_data: object };
    expect(session.customer).toBeUndefined();
    expect(session.subscription_data).toHaveProperty("trial_period_days", 7);
  });

  it("brings someone who subscribed before back as the same customer, with no second trial", async () => {
    customer.mockResolvedValue({ ok: true, customerId: "cus_123" });
    await startCheckout(buyer);
    const session = create.mock.calls[0]?.[0] as { customer?: string; subscription_data: object };
    expect(session.customer).toBe("cus_123");
    expect(session.subscription_data).not.toHaveProperty("trial_period_days");
  });

  it("opens no checkout when the subscription record can't be read, rather than one with a trial", async () => {
    customer.mockResolvedValue({ ok: false, reason: "database_unavailable", cause: "timeout" });
    expect(await startCheckout(buyer)).toEqual({ ok: false, reason: "unavailable" });
    expect(create).not.toHaveBeenCalled();
  });
});
