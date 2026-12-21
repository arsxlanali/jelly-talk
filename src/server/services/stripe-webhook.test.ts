import { describe, expect, it, vi } from "vitest";
import { sendCheckoutCompleted } from "./product-analytics";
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

const analyticsId = "0197b2c4-5d6e-7f80-9a1b-2c3d4e5f6a7b";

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

  it("keeps a subscription whose analytics id is malformed: analytics never decides who has Plus", () => {
    const metadata = { user_id: userId, plan: "yearly", analytics_id: "not an id" };
    expect(toRecord(subscription({ metadata }))).toMatchObject({ userId, plan: "yearly" });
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
      report: vi.fn(),
    });
    expect(applied).toEqual({ ok: true, outcome: "saved" });
    expect(latest).toHaveBeenCalledWith("sub_1");
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ status: "canceled" }));
  });

  it("ignores events that don't change who has Plus", async () => {
    const latest = vi.fn();
    const save = vi.fn();
    const applied = await applyStripeEvent(event("invoice.paid", subscription()), {
      latest,
      save,
      report: vi.fn(),
    });
    expect(applied).toEqual({ ok: true, outcome: "ignored" });
    expect(latest).not.toHaveBeenCalled();
  });

  it("reports a failure so the route can let Stripe retry", async () => {
    const latest = vi.fn().mockRejectedValue(new Error("stripe timeout"));
    const save = vi.fn();
    const applied = await applyStripeEvent(event("customer.subscription.created", subscription()), {
      latest,
      save,
      report: vi.fn(),
    });
    expect(applied).toEqual({ ok: false, cause: "Error: stripe timeout" });
    expect(save).not.toHaveBeenCalled();
  });
});

describe("reporting a completed checkout", () => {
  const saved = () => vi.fn().mockResolvedValue({ ok: true });
  /** Applies an event about a subscription and gives back what was reported. */
  async function reported(type: string, latest: SubscriptionView, save = saved()) {
    const report = vi.fn();
    await applyStripeEvent(event(type, latest), { latest: () => Promise.resolve(latest), save, report });
    return report.mock.calls;
  }
  const created = "customer.subscription.created";
  const withId = { user_id: userId, plan: "yearly", analytics_id: analyticsId };

  it("reports a new subscription with the browser's id, after it is saved", async () => {
    const order: string[] = [];
    await applyStripeEvent(event(created, subscription()), {
      latest: () => Promise.resolve(subscription({ metadata: withId })),
      save: () => {
        order.push("save");
        return Promise.resolve({ ok: true });
      },
      report: (checkout) => {
        order.push("report");
        expect(checkout).toEqual({ plan: "yearly", trial: true, analyticsId });
        return Promise.resolve();
      },
    });
    expect(order).toEqual(["save", "report"]);
  });

  it("reports without an id when it is missing or malformed", async () => {
    const checkout = { plan: "yearly", trial: true, analyticsId: undefined };
    expect(await reported(created, subscription())).toEqual([[checkout]]);
    const metadata = { ...withId, analytics_id: "someone@example.com" };
    expect(await reported(created, subscription({ metadata }))).toEqual([[checkout]]);
  });

  it("says when there was no trial", async () => {
    const paid = subscription({ status: "active", trial_end: null });
    expect(await reported(created, paid)).toEqual([[expect.objectContaining({ trial: false })]]);
  });

  it("stays quiet for later changes, unfinished payments and rows that weren't saved", async () => {
    expect(await reported("customer.subscription.updated", subscription())).toEqual([]);
    expect(await reported("customer.subscription.deleted", subscription())).toEqual([]);
    expect(await reported(created, subscription({ status: "incomplete" }))).toEqual([]);
    const failed = vi.fn().mockResolvedValue({ ok: false, cause: "database down" });
    expect(await reported(created, subscription(), failed)).toEqual([]);
  });

  it("still succeeds when PostHog times out, answers 500 or is misconfigured", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const env = () => ({ NEXT_PUBLIC_POSTHOG_KEY: "phc_test", NEXT_PUBLIC_POSTHOG_HOST: "https://ph.test" });
    const badEnv = () => {
      throw new Error("Invalid analytics environment variables");
    };
    const ok = () => Promise.resolve(new Response());
    const broken = [
      { env, fetch: () => Promise.reject(new DOMException("timed out", "TimeoutError")) },
      { env, fetch: () => Promise.resolve(new Response(null, { status: 500 })) },
      { env: badEnv, fetch: ok },
    ];
    for (const deps of broken) {
      const applied = await applyStripeEvent(event(created, subscription()), {
        latest: () => Promise.resolve(subscription()),
        save: saved(),
        report: (checkout) => sendCheckoutCompleted(checkout, deps),
      });
      expect(applied).toEqual({ ok: true, outcome: "saved" });
    }
    vi.restoreAllMocks();
  });
});
