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
      ["bent", "vent"],
      ["curb", "curve"],
      ["bolt", "volt"],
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

/** The Ear round plays the first six pairs of each contrast, which the list keeps to the most everyday words. */
export const EAR_PAIRS_PER_CONTRAST = 6;
export const earPairs = (contrast: SoundContrast) => contrast.pairs.slice(0, EAR_PAIRS_PER_CONTRAST);

/**
 * Four prebuilt Gemini voices for the Ear round: hearing a sound from several speakers is what trains the ear
 * (bloop-sounds.md). None is a cast member's voice, so a word never sounds like Pip, Sterling or Miso.
 */
export const earVoices = ["Kore", "Aoede", "Iapetus", "Algenib"] as const;
export type EarVoice = (typeof earVoices)[number];

/** Where a word's clip is served from (made by scripts/generate-word-clips.mjs and committed). */
export const earClip = (word: string, voice: EarVoice) =>
  `/audio/bloop/words/${voice.toLowerCase()}/${word}.m4a`;
