import { describe, expect, it } from "vitest";
import { PLUS_SECONDS_PER_DAY, PLUS_SECONDS_PER_MONTH } from "@/features/billing/plans";
import { minutesCap } from "./minutes-cap";

const used = (todaySeconds: number, monthSeconds = todaySeconds) => ({
  read: () => Promise.resolve({ ok: true as const, todaySeconds, monthSeconds }),
});

describe("minutesCap", () => {
  it("is null while a call could still start, down to the shortest one worth making", async () => {
    expect(await minutesCap("u", "plus", used(0))).toBeNull();
    expect(await minutesCap("u", "plus", used(PLUS_SECONDS_PER_DAY - 30))).toBeNull();
    expect(await minutesCap("u", "free", used(0))).toBeNull();
  });

  it("says the day is used up on both plans", async () => {
    expect(await minutesCap("u", "plus", used(PLUS_SECONDS_PER_DAY - 29))).toBe("cap_reached");
    expect(await minutesCap("u", "free", used(180))).toBe("cap_reached");
  });

  it("names the month first: with it used up, coming back tomorrow would not help", async () => {
    const deps = used(PLUS_SECONDS_PER_DAY, PLUS_SECONDS_PER_MONTH);
    expect(await minutesCap("u", "plus", deps)).toBe("month_cap_reached");
  });

  it("has no monthly limit on Free", async () => {
    expect(await minutesCap("u", "free", used(0, PLUS_SECONDS_PER_MONTH))).toBeNull();
  });

  it("lets the call decide when the database can't say", async () => {
    const read = () =>
      Promise.resolve({ ok: false as const, reason: "database_unavailable" as const, cause: "down" });
    expect(await minutesCap("u", "plus", { read })).toBeNull();
  });
});
