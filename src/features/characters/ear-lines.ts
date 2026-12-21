import type { SoundContrast } from "./sound-pairs";

/** One thing Bloop says in the Ear round: shown in his speech bubble, and spoken from `clip` once it is recorded. */
export type EarLine = { text: string; clip: string };

const line = (key: string, text: string): EarLine => ({ text, clip: `/audio/bloop/ear/${key}.m4a` });

/** Right answers in a row that always get a cheer, by how many. */
const streakLines: Readonly<Record<number, EarLine>> = {
  3: line("streak-3", "Three in a row! Ears warming up."),
  5: line("streak-5", "Five in a row! Bat ears. Actual bat ears."),
  8: line("streak-8", "Eight in a row?! Okay, show-off."),
  12: line("streak-12", "Twelve! I'm running out of compliments."),
};

/**
 * What Bloop says while he trains your ear (engineer-reviewed, 22 December 2026). He teases the words, never the
 * learner; after every miss he gives the mouth tip for that pair, which is where the teaching is. One file, so the
 * lines and their clips can be read, changed and recorded together.
 */
export const earLines = {
  start: [line("start-1", "Ears on! First word coming."), line("start-2", "Okay, ears up. Here we go.")],
  tips: {
    ship_sheep: [
      line("tip-ship-1", "Sheep is long: smile and stretch the “ee”. Ship is short and lazy."),
      line("tip-ship-2", "The long one keeps going. The short one stops fast."),
      line("tip-ship-3", "Short “i” is relaxed, mouth barely open. Long “ee” spreads your lips wide."),
    ],
    light_right: [
      line("tip-light-1", "For L, your tongue taps just behind your top teeth. For R, it touches nothing."),
      line("tip-light-2", "R curls back and never lands. L lands right behind your teeth."),
      line("tip-light-3", "Right starts with your lips a little round. Light doesn't."),
    ],
    berry_very: [
      line("tip-berry-1", "B is both lips popping open. V is top teeth on your bottom lip, buzzing."),
      line("tip-berry-2", "Very buzzes. Berry pops."),
      line("tip-berry-3", "Can you hold the sound? That's a V. A B only pops once."),
    ],
    bed_bad: [
      line("tip-bed-1", "Bad opens wider: drop your jaw like you're surprised. Bed stays smaller."),
      line("tip-bed-2", "Bad is wide and flat. Bed is more relaxed, in between."),
      line("tip-bed-3", "Say “aah”, then smile a little: that's the “bad” sound."),
    ],
  } satisfies Record<SoundContrast["id"], readonly EarLine[]>,
  jabs: [
    line("jab-1", "Twins in a trench coat, those two."),
    line("jab-2", "Sneaky pair. I'd mix them up too. I'm a bean."),
    line("jab-3", "Whoever made English owes us both an apology."),
  ],
  /** The third miss in a row: blame the words, and point at the slower replay. */
  ganging: line("ganging", "These two are ganging up on us. Try “Slower”."),
  right: [
    line("right-1", "Yes! Clean."),
    line("right-2", "Nailed it."),
    line("right-3", "Ooh, sharp ears."),
    line("right-4", "Correct. Smugly correct."),
    line("right-5", "That's the one!"),
  ],
  /** Right answers in a row that always get a cheer. */
  streak: streakLines,
  result: {
    perfect: line(
      "result-perfect",
      "Sixteen of sixteen. I have nothing to teach you. …Kidding. Try another pair.",
    ),
    great: line("result-great", "Great ears! The mixed-up ones are waiting below."),
    solid: line("result-solid", "Solid start. Replay the mixed-up words, then go again."),
    rough: line("result-rough", "Rough round, but now your ear knows what to listen for. Again?"),
  },
};

/**
 * Whether Bloop's clips are in public/audio/bloop/ear. Until they are recorded he says his lines in the bubble only,
 * so the page never asks for audio that isn't there.
 */
export const earClipsRecorded = false;
