/**
 * The words Bloop plays with (docs/slices/bloop-sounds.md): four sound contrasts English learners often mix up, each
 * with ten everyday word pairs. Words with two common pronunciations ("read", "live", "row") are left out, so a clip
 * can only ever mean one of its pair. The sound test (scripts/sound-test-bloop.mjs) runs on all of them; the game
 * uses the pairs that pass it.
 */
export type SoundContrast = {
  id: "ship_sheep" | "light_right" | "berry_very" | "bed_bad";
  /** What the learner sees in the picker. */
  label: string;
  pairs: readonly (readonly [string, string])[];
};

export const soundContrasts: readonly SoundContrast[] = [
  {
    id: "ship_sheep",
    label: "Ship or sheep",
    pairs: [
      ["ship", "sheep"],
      ["fill", "feel"],
      ["sit", "seat"],
      ["hit", "heat"],
      ["chip", "cheap"],
      ["bit", "beat"],
      ["slip", "sleep"],
      ["fit", "feet"],
      ["still", "steal"],
      ["mill", "meal"],
    ],
  },
  {
    id: "light_right",
    label: "Light or right",
    pairs: [
      ["light", "right"],
      ["long", "wrong"],
      ["lock", "rock"],
      ["glass", "grass"],
      ["fly", "fry"],
      ["collect", "correct"],
      ["play", "pray"],
      ["lane", "rain"],
      ["lip", "rip"],
      ["load", "road"],
    ],
  },
  {
    id: "berry_very",
    label: "Berry or very",
    pairs: [
      ["berry", "very"],
      ["best", "vest"],
      ["ban", "van"],
      ["boat", "vote"],
      ["bet", "vet"],
      ["bolt", "volt"],
      ["curb", "curve"],
      ["bent", "vent"],
      ["bat", "vat"],
      ["marble", "marvel"],
    ],
  },
  {
    id: "bed_bad",
    label: "Bed or bad",
    pairs: [
      ["bed", "bad"],
      ["men", "man"],
      ["pen", "pan"],
      ["said", "sad"],
      ["set", "sat"],
      ["head", "had"],
      ["beg", "bag"],
      ["met", "mat"],
      ["send", "sand"],
      ["guess", "gas"],
    ],
  },
];
