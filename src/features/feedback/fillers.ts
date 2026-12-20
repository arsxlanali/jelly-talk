import type { TranscriptLine } from "@/features/voice/call-log";
import type { Filler } from "./schema";

/**
 * Fillers that are almost never real content. "like" and "actually" are left out on purpose: counting every "I like
 * tea" as a filler would teach the wrong thing.
 */
const FILLERS = [
  "um",
  "uh",
  "erm",
  "er",
  "hmm",
  "you know",
  "i mean",
  "basically",
  "kind of",
  "sort of",
  "literally",
];

const words = (text: string) => text.toLowerCase().match(/[a-z']+/g) ?? [];

/** Everything the learner said, without the character's lines. */
export const learnerText = (lines: readonly TranscriptLine[]) =>
  lines
    .filter((line) => line.speaker === "user")
    .map((line) => line.text)
    .join(" ");

/** How many words the learner said: below a threshold there is nothing to give feedback on. */
export const learnerWordCount = (lines: readonly TranscriptLine[]) => words(learnerText(lines)).length;

/** Fillers in the learner's speech, most used first. Phrases are matched as whole words ("umbrella" is not "um"). */
export function countFillers(lines: readonly TranscriptLine[]): Filler[] {
  const spoken = ` ${words(learnerText(lines)).join(" ")} `;
  return FILLERS.map((word) => ({ word, count: spoken.split(` ${word} `).length - 1 }))
    .filter((filler) => filler.count > 0)
    .sort((a, b) => b.count - a.count);
}
