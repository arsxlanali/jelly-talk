#!/usr/bin/env node
/**
 * One-off: makes the Ear round's word clips (docs/slices/bloop-sounds.md), every word of earPairs() in every voice of
 * earVoices (src/features/characters/sound-pairs.ts), with Gemini's text-to-speech. Each clip must pass Bloop's own
 * judge (which-word.mjs: the intended word, heard the same with the options swapped) or it is made again, up to three
 * times. Silence is trimmed so a tap plays the word at once. Writes small AAC files to public/audio/bloop/words/ (committed;
 * the app never generates speech at runtime) and a page to listen to them all: trial-output/bloop/review.html, for the
 * fluent listener's check. Skips clips that exist; pass --force to redo them, or --word=sheep for one word.
 *
 *   node --env-file=.env.local --conditions=react-server scripts/generate-word-clips.mjs
 *
 * The free tier is enough: the words are public, nothing personal is sent. If a daily limit stops it, run it again
 * the next day and it carries on. Conversion and trimming use ffmpeg.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { GoogleGenAI } from "@google/genai";
import { patiently } from "./patiently.mjs";
import { appModule, root, switchToTrialKey } from "./load-app.mjs";
import { createJudge } from "./which-word.mjs";

const { soundContrasts, earPairs, earVoices, earClip } = await appModule(
  "features/characters/sound-pairs.ts",
);

/** Google's text-to-speech model (ai.google.dev/gemini-api/docs/generate-content/speech-generation, Dec 2026). */
const TTS_MODEL = "gemini-3.8-flash-tts";
const ATTEMPTS = 3;
const TIMEOUT_MS = 30_000;
/** Below this level counts as silence when trimming the ends. */
const SILENCE = "-45dB";

const key = switchToTrialKey();
const gemini = new GoogleGenAI({ apiKey: key });
const judgeWord = createJudge(key);
const force = process.argv.includes("--force");
const only = process.argv.find((arg) => arg.startsWith("--word="))?.split("=")[1];
const scratch = mkdtempSync(join(tmpdir(), "word-clips-"));
const review = join(root, "trial-output", "bloop");

/** Raw 16-bit PCM (what audio/l16 is) with the 44-byte WAV header in front, so ffmpeg and the judge can read it. */
function wavFromPcm(pcm, rate, channels) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * channels * 2, 28);
  header.writeUInt16LE(channels * 2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/**
 * The word, spoken once in one voice, as WAV. Gemini's TTS models are called through the Interactions API
 * (googleapis.github.io/js-genai, "Audio Output with the Interactions API"): generateContent on v1beta refuses
 * speechConfig. The input is the word alone: these models take no system instruction, and a style note written into
 * the input could be read out with the word.
 */
async function speak(word, voice) {
  const interaction = await patiently("text-to-speech", () =>
    gemini.interactions.create(
      {
        // Interactions default to v1, where the TTS models aren't served yet (404 "set the API version to v1beta").
        api_version: "v1beta",
        model: TTS_MODEL,
        input: word,
        response_modalities: ["audio"],
        generation_config: { speech_config: [{ voice }] },
      },
      { timeout_ms: TIMEOUT_MS },
    ),
  );
  const audio = interaction.output_audio;
  if (!audio?.data) throw new Error("no audio in the answer");
  const bytes = Buffer.from(audio.data, "base64");
  const mime = audio.mime_type ?? "audio/l16";
  if (mime.startsWith("audio/wav")) return bytes;
  if (mime.startsWith("audio/l16"))
    return wavFromPcm(bytes, audio.sample_rate ?? 24_000, audio.channels ?? 1);
  throw new Error(`audio came back as ${mime}, not WAV or raw PCM`);
}

/** Trims silence from both ends (reverse, trim the start, reverse back) and encodes small AAC. */
function save(wav, out) {
  const file = join(scratch, "word.wav");
  writeFileSync(file, wav);
  mkdirSync(dirname(out), { recursive: true });
  const trim = `silenceremove=start_periods=1:start_threshold=${SILENCE}`;
  execFileSync("ffmpeg", [
    ...["-loglevel", "error", "-y", "-i", file],
    ...["-af", `${trim},areverse,${trim},areverse`, "-c:a", "aac", "-b:a", "48k", out],
  ]);
}

/** Makes one clip, trying again until the judge hears the intended word. Returns what the last check said. */
async function makeClip(word, partner, voice, out) {
  let heard = "not made";
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const wav = await speak(word, voice);
      heard = await judgeWord(wav, word, partner);
      if (heard === "right") {
        save(wav, out);
        return heard;
      }
    } catch (error) {
      heard = `error: ${error.message}`;
    }
    console.log(`  retry ${attempt}: ${voice} "${word}" was ${heard}`);
  }
  return heard;
}

const jobs = soundContrasts.flatMap((contrast) =>
  earPairs(contrast).flatMap(([a, b]) => [
    { contrast, word: a, partner: b },
    { contrast, word: b, partner: a },
  ]),
);
const failed = [];
for (const { word, partner } of jobs.filter((job) => !only || job.word === only)) {
  for (const voice of earVoices) {
    const out = join(root, "public", earClip(word, voice));
    if (existsSync(out) && !force) continue;
    const heard = await makeClip(word, partner, voice, out);
    if (heard === "right") console.log(earClip(word, voice));
    else failed.push(`${voice} "${word}" (${heard})`);
  }
}

/** Every pair in every voice, side by side, for a fluent listener. Clips that failed show as missing. */
const player = (word, voice) => {
  const file = join(root, "public", earClip(word, voice));
  return existsSync(file)
    ? `<audio controls preload="none" src="${relative(review, file)}"></audio>`
    : "missing";
};
const rows = jobs.map(
  ({ contrast, word, partner }) =>
    `<tr><td>${contrast.label}</td><th>${word}</th><td>${partner}</td>${earVoices
      .map((voice) => `<td>${player(word, voice)}</td>`)
      .join("")}</tr>`,
);
mkdirSync(review, { recursive: true });
writeFileSync(
  join(review, "review.html"),
  `<!doctype html><meta charset="utf-8"><title>Bloop's word clips</title>
<style>body{font:15px system-ui;margin:2rem}td,th{padding:.25rem .5rem;text-align:left}audio{height:2rem}</style>
<h1>Bloop's word clips</h1><p>Listen to each: is it clearly the word in bold, and never its partner?</p>
<table><tr><th>Contrast</th><th>Word</th><th>Not</th>${earVoices.map((voice) => `<th>${voice}</th>`).join("")}</tr>
${rows.join("\n")}</table>\n`,
);
console.log(`\nReview them in ${join(review, "review.html")}`);
if (failed.length > 0) {
  console.error(`\nNo clip for these (the judge never heard the intended word):\n${failed.join("\n")}`);
  process.exitCode = 1;
}
