import { describe, expect, it } from "vitest";
import { castIds, comingCast, isReady } from "@/features/characters/cast";
import {
  friendToGreet,
  offerFor,
  plusFriendOf,
  plusInOneLine,
  showcaseOrder,
  type PlusFriend,
} from "./offer";

const plusFriends = castIds.filter((id): id is PlusFriend => id !== "pip");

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

  it("never offers to let out a friend who isn't ready yet", () => {
    for (const friend of plusFriends.filter((id) => !isReady(id)))
      expect(offerFor(friend, "locked_character").title).toMatch(/is on the way\.$/);
  });
});

describe("showcaseOrder", () => {
  it("puts the friend the visitor came for first", () => {
    expect(showcaseOrder("bloop")).toEqual(["bloop", "sterling"]);
    expect(showcaseOrder("sterling")).toEqual(["sterling", "bloop"]);
  });

  it("keeps the cast's order for a friend without sections yet", () => {
    expect(showcaseOrder("miso")).toEqual(["sterling", "bloop"]);
  });
});

describe("the friend in an address or a form", () => {
  it("is who the paywall is about, and Sterling for Pip or anything unknown", () => {
    expect(plusFriendOf("bloop")).toBe("bloop");
    expect(plusFriendOf("miso")).toBe("miso");
    for (const asked of ["pip", "nobody", "//evil.test", ["bloop"], undefined])
      expect(plusFriendOf(asked)).toBe("sterling");
  });

  it("greets after checkout only if they are ready to be met", () => {
    expect(friendToGreet("bloop")).toBe("bloop");
    for (const asked of [...comingCast.map(({ id }) => id), "pip", "nobody", ["bloop"], undefined])
      expect(friendToGreet(asked)).toBe("sterling");
  });
});

it("says Plus is only the friends who are ready today", () => {
  expect(plusInOneLine).toContain("Sterling");
  for (const { name } of comingCast) expect(plusInOneLine).not.toContain(name);
});
