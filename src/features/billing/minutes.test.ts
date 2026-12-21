import { describe, expect, it } from "vitest";
import { plusMinutesLine } from "./minutes";
import { MISO_CALL_SECONDS, PLUS_CALL_SECONDS } from "./plans";

const line = (seconds: number, of: "day" | "month" = "day") =>
  plusMinutesLine({ cap: null, seconds, of }, PLUS_CALL_SECONDS);

describe("plusMinutesLine", () => {
  it("says what is left and what a call takes", () => {
    expect(line(900)).toBe("15 of today’s 15 minutes left. A call uses 10.");
    expect(line(600)).toBe("10 of today’s 15 minutes left. A call uses 10.");
  });

  it("counts a Miso scene as shorter than a call", () => {
    expect(plusMinutesLine({ cap: null, seconds: 300, of: "day" }, MISO_CALL_SECONDS, "scene")).toBe(
      "5 of today’s 15 minutes left. A scene uses 5.",
    );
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
