import { describe, expect, it } from "vitest";
import { TRIAL_DAYS, trialEndsOn } from "./plans";

describe("trialEndsOn", () => {
  it("is the day the trial ends, TRIAL_DAYS from now", () => {
    expect(TRIAL_DAYS).toBe(7);
    expect(trialEndsOn(new Date(2026, 11, 21, 12))).toBe("28 December");
  });

  it("crosses into the next month and year", () => {
    expect(trialEndsOn(new Date(2026, 11, 28, 12))).toBe("4 January");
  });
});
