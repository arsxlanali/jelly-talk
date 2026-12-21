import { describe, expect, it } from "vitest";
import { castIds, comingCast, takesCalls } from "@/features/characters/cast";
import { offerFor, plusInOneLine, type PlusFriend } from "./offer";

const plusFriends = castIds.filter((id): id is PlusFriend => id !== "pip");

describe("offerFor", () => {
  it("answers what the visitor just wanted", () => {
    expect(offerFor("sterling", "result").title).toBe("Your full report is ready.");
    expect(offerFor("sterling", "daily_cap").title).toBe("Keep talking today.");
    expect(offerFor("sterling", "locked_character").title).toBe("Let Sterling out.");
    expect(offerFor("sterling", undefined)).toEqual(offerFor("sterling", "direct"));
  });

  it("never offers to let out a friend who can't take calls yet", () => {
    for (const friend of plusFriends.filter((id) => !takesCalls(id)))
      expect(offerFor(friend, "locked_character").title).toMatch(/is on the way\.$/);
  });
});

it("says Plus is only the friends who take calls today", () => {
  expect(plusInOneLine).toContain("Sterling");
  for (const { name } of comingCast) expect(plusInOneLine).not.toContain(name);
});
