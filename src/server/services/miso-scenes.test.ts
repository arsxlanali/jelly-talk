import { describe, expect, it } from "vitest";
import { travelSceneSchema, travelScenes } from "@/features/characters/travel-scenes";
import { misoInstructions } from "./miso-scenes";

/** Words from each scene's surprise that must never reach the browser's card. */
const surpriseWords = { cafe: ["sold out", "last one"], hotel: ["tomorrow"] } as const;

describe("misoInstructions", () => {
  it.each(travelSceneSchema.options)(
    "gives Miso the %s scene's goal, the card's facts and the surprise",
    (scene) => {
      const instructions = misoInstructions(scene);
      expect(instructions).toContain(travelScenes[scene].goal);
      for (const { value } of travelScenes[scene].facts) expect(instructions).toContain(value);
      for (const word of surpriseWords[scene]) expect(instructions).toContain(word);
    },
  );
});

describe("travelScenes", () => {
  it.each(travelSceneSchema.options)("never gives the %s surprise away on the card", (scene) => {
    const card = JSON.stringify(travelScenes[scene]).toLowerCase();
    for (const word of surpriseWords[scene]) expect(card).not.toContain(word);
  });

  it("accepts only the listed scenes", () => {
    expect(travelSceneSchema.safeParse("station").success).toBe(false);
  });
});
