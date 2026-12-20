import { cast } from "@/features/characters/cast";
import type { Beat } from "@/features/jelly/stage/director";

/**
 * The landing's story, one beat per section (same ids as the sections' `data-beat`): who is on stage, the wall's
 * colour and giant word, and where the cast stands. On wide screens the cast stands opposite the text; on a phone
 * it stands in the top of the screen, above the text.
 */
export const openingBeat: Beat = {
  id: "hello",
  cast: ["pip"],
  world: "pip",
  word: "Speak up!",
  wide: { x: 0.42, y: -0.06, size: 0.52 },
  narrow: { x: 0, y: 0.4, size: 0.3 },
  mood: "happy",
};

export const beats: readonly Beat[] = [
  openingBeat,
  {
    id: "talk",
    cast: ["pip"],
    world: "pip",
    word: cast.pip.word,
    wide: { x: -0.44, y: -0.04, size: 0.44 },
    narrow: { x: 0, y: 0.42, size: 0.27 },
    mood: "listening",
  },
  {
    id: "fixes",
    cast: ["pip"],
    world: "pip",
    word: "Better!",
    wide: { x: 0.44, y: -0.04, size: 0.44 },
    narrow: { x: 0, y: 0.42, size: 0.27 },
    mood: "encouraging",
  },
  {
    id: "cast",
    cast: ["pip", "sterling", "bloop", "miso"],
    world: "pip",
    word: "Plus",
    // Low enough that the picked friend's pitch bubble clears the subtitle.
    wide: { x: 0, y: -0.04, size: 0.32 },
    // Low and large on a phone: the name plate sits just under the podium, with no card between.
    narrow: { x: 0, y: -0.06, size: 0.25 },
    mood: "happy",
  },
  {
    id: "sterling",
    cast: ["sterling"],
    world: "sterling",
    word: cast.sterling.word,
    wide: { x: 0.42, y: -0.04, size: 0.48 },
    narrow: { x: 0, y: 0.42, size: 0.28 },
  },
  {
    id: "bloop",
    cast: ["bloop"],
    world: "bloop",
    word: cast.bloop.word,
    wide: { x: -0.42, y: -0.08, size: 0.46 },
    narrow: { x: 0, y: 0.42, size: 0.28 },
    mood: "happy",
  },
  {
    id: "miso",
    cast: ["miso"],
    world: "miso",
    word: cast.miso.word,
    wide: { x: 0.42, y: -0.1, size: 0.48 },
    narrow: { x: 0, y: 0.42, size: 0.28 },
    mood: "encouraging",
  },
  {
    id: "start",
    cast: ["pip"],
    world: "pip",
    word: "Your turn!",
    wide: { x: 0.42, y: -0.06, size: 0.5 },
    narrow: { x: 0, y: 0.4, size: 0.3 },
    mood: "happy",
  },
];
