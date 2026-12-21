import { describe, expect, it } from "vitest";
import { dayReturnsAt, poolReturnsOn } from "./plans";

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

describe("dayReturnsAt", () => {
  const justAfterMidnightInKarachi = new Date("2026-12-21T19:03:00Z");

  it("is the next UTC midnight on the visitor's own clock", () => {
    expect(dayReturnsAt(justAfterMidnightInKarachi, "Asia/Karachi")).toBe("05:00");
    expect(dayReturnsAt(justAfterMidnightInKarachi, "America/New_York")).toBe("19:00");
    expect(dayReturnsAt(justAfterMidnightInKarachi, "Asia/Kolkata")).toBe("05:30");
  });

  it("says midnight where that is midnight", () => {
    expect(dayReturnsAt(justAfterMidnightInKarachi, "Europe/London")).toBe("midnight");
  });
});
