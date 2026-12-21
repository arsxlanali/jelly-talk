import { describe, expect, it } from "vitest";
import { poolReturnsOn } from "./plans";

describe("poolReturnsOn", () => {
  it("is the first of next month", () => {
    expect(poolReturnsOn(new Date("2026-12-21T10:00:00Z"))).toBe("1 January");
    expect(poolReturnsOn(new Date("2027-02-28T23:00:00Z"))).toBe("1 March");
  });

  it("counts months in UTC, like the reservation", () => {
    // Already 1 Feb in Karachi, still January in UTC: the pool resets on 1 February.
    expect(poolReturnsOn(new Date("2027-01-31T22:30:00Z"))).toBe("1 February");
  });
});
