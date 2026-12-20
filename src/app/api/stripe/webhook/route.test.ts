import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";

const secret = "whsec_test_secret";
vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_route");
vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);

// The table's primary key, in memory: the route must not apply an event id it has already taken.
const taken = new Set<string>();
vi.mock("@/server/db/stripe-events", () => ({
  takeStripeEvent: (id: string) => {
    const fresh = !taken.has(id);
    taken.add(id);
    return Promise.resolve({ ok: true, fresh });
  },
  releaseStripeEvent: (id: string) => {
    taken.delete(id);
    return Promise.resolve({ ok: true });
  },
}));
const applyStripeEvent = vi.fn();
vi.mock("@/server/services/stripe-webhook", () => ({ applyStripeEvent }));

const { POST } = await import("./route");

const payload = JSON.stringify({
  id: "evt_replayed",
  object: "event",
  type: "customer.subscription.created",
  data: { object: { object: "subscription", id: "sub_1" } },
});

/** A delivery as Stripe signs it, with the same helper Stripe's SDK offers for tests. */
function delivery(body = payload, signingSecret = secret) {
  const signature = new Stripe("sk_test_route").webhooks.generateTestHeaderString({
    payload: body,
    secret: signingSecret,
  });
  return new Request("http://localhost/api/stripe/webhook", {
    method: "POST",
    headers: { "stripe-signature": signature },
    body,
  });
}

describe("POST /api/stripe/webhook", () => {
  beforeEach(() => {
    taken.clear();
    applyStripeEvent.mockReset().mockResolvedValue({ ok: true, outcome: "saved" });
  });

  it("applies an event once, however many times Stripe delivers it", async () => {
    expect((await POST(delivery())).status).toBe(200);
    const replay = await POST(delivery());
    expect(replay.status).toBe(200);
    expect(await replay.json()).toEqual({ received: true, duplicate: true });
    expect(applyStripeEvent).toHaveBeenCalledOnce();
  });

  it("rejects a body signed with another secret, before touching anything", async () => {
    expect((await POST(delivery(payload, "whsec_someone_else"))).status).toBe(400);
    expect(taken.size).toBe(0);
    expect(applyStripeEvent).not.toHaveBeenCalled();
  });

  it("lets go of an event that failed to apply, so Stripe's retry applies it", async () => {
    applyStripeEvent.mockResolvedValueOnce({ ok: false, cause: "stripe timeout" });
    expect((await POST(delivery())).status).toBe(500);
    expect((await POST(delivery())).status).toBe(200);
    expect(applyStripeEvent).toHaveBeenCalledTimes(2);
  });
});
