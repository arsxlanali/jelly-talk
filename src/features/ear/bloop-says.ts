import { earLines, type EarLine } from "@/features/characters/ear-lines";
import type { SoundContrast } from "@/features/characters/sound-pairs";

/** What Bloop says at one moment of the round: nothing, one line, or a jab and then the tip. */
export type EarSaying = readonly EarLine[];

export type EarSayMoment =
  | { step: "start" }
  | {
      step: "answered";
      right: boolean;
      hitsInARow: number;
      missesInARow: number;
      contrast: SoundContrast["id"];
    }
  | { step: "result"; right: number; of: number };

/** A plain right answer gets a line about this often: every time would get old by word five. */
const RIGHT_LINE_CHANCE = 1 / 3;
/** A miss starts with a jab at the words about this often; the tip always comes. */
const JAB_CHANCE = 1 / 2;
/** Misses in a row after which Bloop blames the pair and points at "Slower". */
const GANGING_AFTER = 3;

type Pick = (lines: readonly EarLine[]) => EarLine | undefined;

/** A line not said yet this round when there is one, chosen at random; `said` is the round's memory. */
function picker(random: () => number, said: ReadonlySet<string>): Pick {
  return (lines) => {
    const fresh = lines.filter((line) => !said.has(line.text));
    const from = fresh.length > 0 ? fresh : lines;
    return from[Math.floor(random() * from.length)];
  };
}

const present = (lines: readonly (EarLine | undefined)[]): EarSaying =>
  lines.filter((line): line is EarLine => line !== undefined);

function afterRight(hitsInARow: number, random: () => number, pick: Pick): EarSaying {
  const streak = earLines.streak[hitsInARow];
  if (streak) return [streak];
  return random() < RIGHT_LINE_CHANCE ? present([pick(earLines.right)]) : [];
}

function afterMiss(moment: Extract<EarSayMoment, { step: "answered" }>, random: () => number, pick: Pick) {
  const tip = pick(earLines.tips[moment.contrast]);
  if (moment.missesInARow >= GANGING_AFTER) return present([earLines.ganging, tip]);
  return present([random() < JAB_CHANCE ? pick(earLines.jabs) : undefined, tip]);
}

function afterRound(right: number, of: number): EarLine {
  const { perfect, great, solid, rough } = earLines.result;
  if (right === of) return perfect;
  if (right / of >= 0.75) return great;
  return right / of >= 0.5 ? solid : rough;
}

/**
 * What Bloop says now. He opens the round, coaches after every miss (the pair's mouth tip, sometimes after a jab at
 * the words), cheers streaks and now and then a right answer, and sums up the round. `random` is injectable so
 * tests are repeatable.
 */
export function bloopSays(
  moment: EarSayMoment,
  said: ReadonlySet<string>,
  random: () => number = Math.random,
): EarSaying {
  const pick = picker(random, said);
  if (moment.step === "start") return present([pick(earLines.start)]);
  if (moment.step === "result") return [afterRound(moment.right, moment.of)];
  return moment.right ? afterRight(moment.hitsInARow, random, pick) : afterMiss(moment, random, pick);
}

/** About how long a saying takes to say, so the next word waits for Bloop to finish (speech runs ~14 letters a second). */
export function sayingMs(saying: EarSaying): number {
  const letters = saying.reduce((sum, line) => sum + line.text.length, 0);
  return letters === 0 ? 0 : Math.max(1200, letters * 70);
}
