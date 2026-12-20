import { describe, expect, it, vi } from "vitest";
import { isPlus, planOf } from "./entitlements";

vi.mock("server-only", () => ({}));

const now = new Date("2026-12-20T12:00:00Z");
const later = new Date("2026-12-27T12:00:00Z");
const earlier = new Date("2026-12-19T12:00:00Z");

describe("isPlus", () => {
  it("counts a trial and an active subscription while the period runs", () => {
    expect(isPlus({ status: "trialing", currentPeriodEnd: later }, now)).toBe(true);
    expect(isPlus({ status: "active", currentPeriodEnd: later }, now)).toBe(true);
  });

  it("refuses an ended period, even if the status was never updated", () => {
    expect(isPlus({ status: "active", currentPeriodEnd: earlier }, now)).toBe(false);
  });

  it("refuses canceled, unpaid and past-due subscriptions, and no subscription at all", () => {
    for (const status of ["canceled", "unpaid", "past_due", "incomplete"]) {
      expect(isPlus({ status, currentPeriodEnd: later }, now)).toBe(false);
    }
    expect(isPlus(null, now)).toBe(false);
  });
});

describe("planOf", () => {
  it("fails closed to free when the database can't answer", async () => {
    const read = vi.fn().mockResolvedValue({ ok: false, reason: "database_unavailable", cause: "down" });
    await expect(planOf("user-1", { read })).resolves.toBe("free");
  });
});
