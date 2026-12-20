import { describe, expect, it, vi } from "vitest";
import { applyStripeEvent, toRecord, type SubscriptionView } from "./stripe-webhook";

vi.mock("server-only", () => ({}));

const userId = "0c8f1f3e-6a4b-4f7d-9c2e-1a2b3c4d5e6f";

function subscription(overrides: Partial<SubscriptionView> = {}): SubscriptionView {
  return {
    id: "sub_1",
    customer: "cus_1",
    status: "trialing",
    trial_end: 1_766_800_000,
    metadata: { user_id: userId, plan: "yearly" },
    items: { data: [{ current_period_end: 1_766_800_000 }] },
    ...overrides,
  };
}

const event = (type: string, object: SubscriptionView) => ({
  type,
  data: { object: { object: "subscription", ...object } },
});

describe("toRecord", () => {
  it("maps a subscription with our metadata to the stored row", () => {
    expect(toRecord(subscription())).toEqual({
      userId,
      plan: "yearly",
      customerId: "cus_1",
      subscriptionId: "sub_1",
      status: "trialing",
      currentPeriodEnd: new Date(1_766_800_000_000),
      trialEnd: new Date(1_766_800_000_000),
    });
  });

  it("refuses a subscription that wasn't started by our checkout", () => {
    expect(toRecord(subscription({ metadata: {} }))).toBeNull();
    expect(toRecord(subscription({ metadata: { user_id: "not-a-uuid", plan: "yearly" } }))).toBeNull();
  });
});

describe("applyStripeEvent", () => {
  it("stores Stripe's latest view, not the possibly stale one in the event", async () => {
    const latest = vi.fn().mockResolvedValue(subscription({ status: "canceled" }));
    const save = vi.fn().mockResolvedValue({ ok: true });
    const applied = await applyStripeEvent(event("customer.subscription.updated", subscription()), {
      latest,
      save,
    });
    expect(applied).toEqual({ ok: true, outcome: "saved" });
    expect(latest).toHaveBeenCalledWith("sub_1");
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ status: "canceled" }));
  });

  it("ignores events that don't change who has Plus", async () => {
    const latest = vi.fn();
    const save = vi.fn();
    const applied = await applyStripeEvent(event("invoice.paid", subscription()), { latest, save });
    expect(applied).toEqual({ ok: true, outcome: "ignored" });
    expect(latest).not.toHaveBeenCalled();
  });

  it("reports a failure so the route can let Stripe retry", async () => {
    const latest = vi.fn().mockRejectedValue(new Error("stripe timeout"));
    const save = vi.fn();
    const applied = await applyStripeEvent(event("customer.subscription.created", subscription()), {
      latest,
      save,
    });
    expect(applied).toEqual({ ok: false, cause: "Error: stripe timeout" });
    expect(save).not.toHaveBeenCalled();
  });
});
