import { z } from "zod";

/**
 * The travel scenes Miso plays (docs/slices/miso-travel.md). A fixed list, never free text, so the learner's choice
 * reaches Miso's instructions without anything they typed. Safe for the browser: this is what the scene card shows.
 * What goes wrong in each scene is not here; it lives on the server (miso-scenes.ts) so the card can't give it away.
 */
export const travelSceneSchema = z.enum(["cafe", "hotel"]);
export type TravelScene = z.infer<typeof travelSceneSchema>;

export type TravelSceneCard = {
  /** The picker's label. */
  label: string;
  /** What the learner came for, as the card's title. */
  goal: string;
  /** The result's title when they got it. */
  won: string;
  /** Invented facts the learner can use, so nobody reads out a real booking or passport number. */
  facts: readonly { label: string; value: string }[];
  /** Three phrases that help in this scene. */
  phrases: readonly [string, string, string];
};

export const travelScenes: Record<TravelScene, TravelSceneCard> = {
  cafe: {
    label: "Café",
    goal: "Order a lunch with no meat",
    won: "You got your lunch.",
    facts: [
      { label: "You eat", value: "No meat, fish is fine" },
      { label: "You have", value: "About 15 euros" },
    ],
    phrases: ["Does it have meat in it?", "What do you recommend instead?", "Could I have…?"],
  },
  hotel: {
    label: "Hotel",
    goal: "Get your room key tonight",
    won: "You got the room.",
    facts: [
      { label: "You booked", value: "2 nights, from today" },
      { label: "Name", value: "Rivera" },
    ],
    phrases: ["I have a booking under…", "Could you check again?", "What can you do for tonight?"],
  },
};
