import { describe, expect, it } from "vitest";
import { plusMinutesLine } from "./minutes";
import { PLUS_CALL_SECONDS } from "./plans";

const line = (seconds: number, of: "day" | "month" = "day") =>
  plusMinutesLine({ cap: null, seconds, of }, PLUS_CALL_SECONDS);

describe("plusMinutesLine", () => {
  it("says what is left and what a call takes", () => {
    expect(line(900)).toBe("15 of today’s 15 minutes left. A call uses 10.");
    expect(line(600)).toBe("10 of today’s 15 minutes left. A call uses 10.");
  });

  it("warns before a call that would be cut short", () => {
    expect(line(300)).toBe("Only 5 minutes left today, so this call will be short.");
  });

  it("never promises zero minutes for a call that can still start", () => {
    expect(line(30)).toBe("Only 1 minute left today, so this call will be short.");
  });

  it("counts the month's minutes when they run out first", () => {
    expect(line(300, "month")).toBe("Only 5 minutes left this month, so this call will be short.");
  });
});
