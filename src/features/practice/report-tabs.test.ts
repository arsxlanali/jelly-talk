import { describe, expect, it } from "vitest";
import { reportTabOf, turnBetween } from "./report-tabs";

describe("the report tabs", () => {
  it("opens the asked friend's tab, and Pip's for anything else", () => {
    expect(reportTabOf("sterling")).toBe("sterling");
    expect(reportTabOf("miso")).toBe("miso");
    expect(reportTabOf(undefined)).toBe("pip");
    expect(reportTabOf("nobody")).toBe("pip");
    expect(reportTabOf(["sterling", "bloop"])).toBe("pip");
  });

  it("slides toward the friend further along the row, and back toward the start", () => {
    expect(turnBetween("pip", "sterling")).toBe("tab-next");
    expect(turnBetween("pip", "miso")).toBe("tab-next");
    expect(turnBetween("bloop", "sterling")).toBe("tab-back");
    expect(turnBetween("miso", "pip")).toBe("tab-back");
  });
});
