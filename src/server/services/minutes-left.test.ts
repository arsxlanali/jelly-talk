import { describe, expect, it } from "vitest";
import { PLUS_SECONDS_PER_DAY, PLUS_SECONDS_PER_MONTH } from "@/features/billing/plans";
import { minutesLeft } from "./minutes-left";

const used = (todaySeconds: number, monthSeconds = todaySeconds) => ({
  read: () => Promise.resolve({ ok: true as const, todaySeconds, monthSeconds }),
});

describe("minutesLeft", () => {
  it("counts down the day, down to the shortest call worth making", async () => {
    expect(await minutesLeft("u", "plus", used(0))).toEqual({ cap: null, seconds: 900, of: "day" });
    expect(await minutesLeft("u", "plus", used(600))).toEqual({ cap: null, seconds: 300, of: "day" });
    expect(await minutesLeft("u", "plus", used(PLUS_SECONDS_PER_DAY - 30))).toMatchObject({ cap: null });
  });

  it("says the day is used up on both plans", async () => {
    expect(await minutesLeft("u", "plus", used(PLUS_SECONDS_PER_DAY - 29))).toMatchObject({
      cap: "cap_reached",
    });
    expect(await minutesLeft("u", "free", used(180))).toEqual({ cap: "cap_reached", seconds: 0, of: "day" });
  });

  it("counts the month's minutes when they run out before the day's", async () => {
    const deps = used(0, PLUS_SECONDS_PER_MONTH - 300);
    expect(await minutesLeft("u", "plus", deps)).toEqual({ cap: null, seconds: 300, of: "month" });
  });

  it("names the month first: with it used up, coming back tomorrow would not help", async () => {
    const deps = used(PLUS_SECONDS_PER_DAY, PLUS_SECONDS_PER_MONTH);
    expect(await minutesLeft("u", "plus", deps)).toMatchObject({ cap: "month_cap_reached", seconds: 0 });
  });

  it("has no monthly limit on Free", async () => {
    expect(await minutesLeft("u", "free", used(0, PLUS_SECONDS_PER_MONTH))).toMatchObject({ cap: null });
  });

  it("lets the call decide when the database can't say", async () => {
    const read = () =>
      Promise.resolve({ ok: false as const, reason: "database_unavailable" as const, cause: "down" });
    expect(await minutesLeft("u", "plus", { read })).toBeNull();
  });
});
