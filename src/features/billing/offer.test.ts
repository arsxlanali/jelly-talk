import { describe, expect, it } from "vitest";
import { offerFor, plusFriendOf, plusInOneLine, showcaseOrder } from "./offer";

describe("offerFor", () => {
  it("answers what the visitor just wanted", () => {
    expect(offerFor("sterling", "result").title).toBe("Your full report is ready.");
    expect(offerFor("sterling", "daily_cap").title).toBe("Keep talking today.");
    expect(offerFor("sterling", "locked_character").title).toBe("Let Sterling out.");
    expect(offerFor("sterling", undefined)).toEqual(offerFor("sterling", "direct"));
  });

  it("sells Bloop's game, though he takes no calls", () => {
    expect(offerFor("bloop", "locked_character").title).toBe("Let Bloop out.");
  });
});

describe("showcaseOrder", () => {
  it("puts the friend the visitor came for first", () => {
    expect(showcaseOrder("sterling")).toEqual(["sterling", "bloop", "miso"]);
    expect(showcaseOrder("bloop")).toEqual(["bloop", "sterling", "miso"]);
    expect(showcaseOrder("miso")).toEqual(["miso", "sterling", "bloop"]);
  });
});

describe("the friend in an address or a form", () => {
  it("is who the paywall is about and who greets them after checkout, and Sterling for Pip or anything unknown", () => {
    expect(plusFriendOf("bloop")).toBe("bloop");
    expect(plusFriendOf("miso")).toBe("miso");
    for (const asked of ["pip", "nobody", "//evil.test", ["bloop"], undefined])
      expect(plusFriendOf(asked)).toBe("sterling");
  });
});

it("names every Plus friend in the one line about Plus", () => {
  for (const name of ["Sterling", "Bloop", "Miso"]) expect(plusInOneLine).toContain(name);
});
