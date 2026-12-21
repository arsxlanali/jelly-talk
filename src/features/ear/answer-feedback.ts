"use client";

/**
 * What an answer sounds and feels like: a short rising chime when it is right, a soft low "bonk" and a double buzz
 * when it is wrong. The tones are made here with Web Audio rather than shipped as files: two notes need no download
 * and can't fail to load. Vibration is Android-only (Safari on iOS has no Vibration API), so on an iPhone the shake
 * on screen is the whole of it.
 */

let context: AudioContext | undefined;

/**
 * The round's one audio context, made on the first tap (Start, or an answer), so the browser lets it play. Bloop's
 * voice plays through it too.
 */
export function earAudio(): AudioContext | undefined {
  if (typeof window === "undefined" || !("AudioContext" in window)) return undefined;
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
  return context;
}

type Note = { from: number; to: number; at: number; length: number; wave: OscillatorType; volume: number };

function play(ctx: AudioContext, { from, to, at, length, wave, volume }: Note) {
  const start = ctx.currentTime + at;
  const tone = ctx.createOscillator();
  const gain = ctx.createGain();
  tone.type = wave;
  tone.frequency.setValueAtTime(from, start);
  tone.frequency.exponentialRampToValueAtTime(to, start + length);
  // A quick swell and a long tail, so it reads as a tap on glass rather than a beep.
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  tone.connect(gain).connect(ctx.destination);
  tone.start(start);
  tone.stop(start + length + 0.02);
}

/** Two notes up a fourth: "yes". */
const chime: readonly Note[] = [
  { from: 660, to: 660, at: 0, length: 0.12, wave: "sine", volume: 0.12 },
  { from: 880, to: 880, at: 0.08, length: 0.22, wave: "sine", volume: 0.12 },
];

/** One soft note that sags: "nope", without a buzzer's sting. */
const bonk: readonly Note[] = [{ from: 220, to: 140, at: 0, length: 0.2, wave: "triangle", volume: 0.18 }];

const WRONG_BUZZ_MS = [30, 40, 30];

export function answerFeedback(right: boolean) {
  const ctx = earAudio();
  if (ctx) for (const note of right ? chime : bonk) play(ctx, note);
  if (!right && typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(WRONG_BUZZ_MS);
}
