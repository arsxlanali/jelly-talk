import type { Mood } from "@/features/jelly/brain/expressions";
import { earPairs, earVoices, type EarVoice, type SoundContrast } from "@/features/characters/sound-pairs";

/** Goes in one Ear round (docs/slices/bloop-sounds.md): enough to hear each word, short enough to replay. */
export const EAR_GOES = 16;

export type EarGo = {
  /** The word on the clip. */
  word: string;
  /** The two buttons, always in the pair's own order, so "ship" is never on the right in one go and left the next. */
  options: readonly [string, string];
  voice: EarVoice;
};

/** Each word at most twice, the same word never twice in a row, and never twice in the same voice. */
function fair(goes: readonly EarGo[]): boolean {
  const seen = new Set<string>();
  return goes.every((go, index) => {
    const key = `${go.word}/${go.voice}`;
    if (seen.has(key) || goes[index - 1]?.word === go.word) return false;
    seen.add(key);
    return true;
  });
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const [a, b] = [copy[i], copy[j]];
    if (a === undefined || b === undefined) continue;
    [copy[i], copy[j]] = [b, a];
  }
  return copy;
}

/**
 * One round for a contrast: every word of its Ear pairs once, a few twice, and the four voices in turn so each is
 * heard four times. Shuffled until it is fair; `random` is injectable so tests are repeatable.
 */
export function buildEarRound(contrast: SoundContrast, random: () => number = Math.random): EarGo[] {
  const pairs = earPairs(contrast);
  const words = pairs.flatMap((pair) => pair.map((word) => ({ word, options: pair })));
  const voices = shuffled(earVoices, random);
  const voiceAt = (index: number): EarVoice => voices[index % voices.length] ?? earVoices[0];
  for (let attempt = 0; ; attempt++) {
    const extra = shuffled(words, random).slice(0, EAR_GOES - words.length);
    const goes = shuffled([...words, ...extra], random).map((go, index) => ({
      ...go,
      voice: voiceAt(index),
    }));
    // A fair order turns up within a few tries; the cap only guards against a list too small to allow one.
    if (fair(goes) || attempt === 200) return goes;
  }
}

export type EarAnswer = { go: EarGo; picked: string };

export type EarResult = {
  right: number;
  of: number;
  /** Words heard as their partner, once each, in the order they came up: what to listen to again. */
  mixedUp: { word: string; heardAs: string; voice: EarVoice }[];
};

export function earResult(answers: readonly EarAnswer[]): EarResult {
  const wrong = answers.filter(({ go, picked }) => picked !== go.word);
  const mixedUp = wrong
    .filter(({ go }, index) => wrong.findIndex((other) => other.go.word === go.word) === index)
    .map(({ go, picked }) => ({ word: go.word, heardAs: picked, voice: go.voice }));
  return { right: answers.length - wrong.length, of: answers.length, mixedUp };
}

/** How many answers in a row, counting back from the last, were wrong. */
export function missesInARow(answers: readonly EarAnswer[]): number {
  const lastRight = answers.findLastIndex(({ go, picked }) => picked === go.word);
  return answers.length - 1 - lastRight;
}

/** How many answers in a row, counting back from the last, were right: the streak the round shows. */
export function hitsInARow(answers: readonly EarAnswer[]): number {
  const lastWrong = answers.findLastIndex(({ go, picked }) => picked !== go.word);
  return answers.length - 1 - lastWrong;
}

/** Right answers in a row that earn the streak badge (and every one after it). */
export const STREAK_FROM = 3;

/** One mark per answered go, in order: what the progress bar fills with. */
export type EarMark = "right" | "wrong";

export function earMarks(answers: readonly EarAnswer[]): EarMark[] {
  return answers.map(({ go, picked }) => (picked === go.word ? "right" : "wrong"));
}

/** Misses in a row that make Bloop grumpy at the pair (and say so). */
export const GRUMPY_AFTER_MISSES = 3;

/** A result at or above this share of right answers makes Bloop happy; below it he encourages. */
const HAPPY_SHARE = 0.75;

export type EarMoment =
  | { step: "listening"; playing: boolean }
  | { step: "answered"; answers: readonly EarAnswer[] }
  | { step: "result"; result: EarResult };

/**
 * Bloop's face for the moment (engineer's call: grumpy at the words, never at the learner). He listens with you,
 * bounces at a right answer, droops at a miss, squints at a second, and is cross at the third in a row, at the
 * sneaky pair. One right answer brings him straight back.
 */
export function bloopMood(moment: EarMoment): Mood | undefined {
  if (moment.step === "result")
    return moment.result.right / moment.result.of >= HAPPY_SHARE ? "happy" : "encouraging";
  if (moment.step === "listening") return moment.playing ? "listening" : undefined;
  const misses = missesInARow(moment.answers);
  if (misses === 0) return "happy";
  if (misses >= GRUMPY_AFTER_MISSES) return "grumpy";
  return misses === 1 ? "sad" : "skeptical";
}
