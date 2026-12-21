#!/usr/bin/env node
/**
 * Bloop's sound test (docs/slices/bloop-sounds.md): when someone says one word of a pair, can Gemini tell which one it
 * heard? If it can't for at least 90% of clips, the game's Mouth round is dropped. Two steps:
 *
 *   record   Shows the 80 words of src/features/characters/sound-pairs.ts in a shuffled order and records each
 *            one from the Mac's microphone with ffmpeg (2.5 s, 16 kHz mono WAV). Resumes where it stopped.
 *   judge    Asks the flash model, twice per clip with the two words in swapped order, which word it heard. It is
 *            never told which one was meant. A word counts as heard only when both runs agree; otherwise "not sure".
 *
 *   node --conditions=react-server scripts/sound-test-bloop.mjs record [--mic=0] [--redo=word]
 *   node --env-file=.env.trial --conditions=react-server scripts/sound-test-bloop.mjs judge
 *
 * Say each word plainly, as in a sentence, without stretching the sound. Your own voice only: on the free tier people
 * at Google may review what is sent (.env.trial holds a free-tier GEMINI_API_KEY). The clips and results stay in
 * git-ignored trial-output/bloop/. `ffmpeg -f avfoundation -list_devices true -i ""` lists microphones.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { appModule, root } from "./load-app.mjs";

const { soundContrasts } = await appModule("features/characters/sound-pairs.ts");
const { FLASH_MODEL } = await appModule("server/services/flash-model.ts");

/** The plan's mark for keeping the Mouth round. */
const PASS_RATE = 0.9;
const CLIP_SECONDS = 2.5;
const JUDGE_TIMEOUT_MS = 20_000;

const out = join(root, "trial-output", "bloop");
const clips = join(out, "clips");
const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split("=")[1];

/** Every word with its partner and contrast, in a fixed shuffled order, so pairs are never read side by side. */
function wordList() {
  const words = soundContrasts.flatMap(({ id, pairs }) =>
    pairs.flatMap(([a, b]) => [
      { word: a, partner: b, contrast: id },
      { word: b, partner: a, contrast: id },
    ]),
  );
  // A seeded shuffle (mulberry32), so a resumed recording keeps the same order.
  let seed = 8;
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = words.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [words[i], words[j]] = [words[j], words[i]];
  }
  return words;
}

const clipPath = (word) => join(clips, `${word}.wav`);

function recordClip(word, mic) {
  execFileSync("ffmpeg", [
    ...["-loglevel", "error", "-y", "-f", "avfoundation", "-i", `:${mic}`],
    ...["-t", String(CLIP_SECONDS), "-ac", "1", "-ar", "16000", clipPath(word)],
  ]);
}

async function record() {
  mkdirSync(clips, { recursive: true });
  const mic = option("mic") ?? "0";
  const redo = option("redo");
  const words = wordList().filter(({ word }) => (redo ? word === redo : !existsSync(clipPath(word))));
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  console.log(`${words.length} words to record. Press Enter, then say the word once, plainly.\n`);
  for (const [index, { word }] of words.entries()) {
    for (;;) {
      await prompt.question(`${index + 1}/${words.length}  Say:  ${word.toUpperCase()}   [Enter]`);
      recordClip(word, mic);
      const again = await prompt.question("  Saved. Enter = next, r = record again: ");
      if (again.trim().toLowerCase() !== "r") break;
    }
  }
  prompt.close();
  console.log(`\nDone. Clips are in ${clips}`);
}

const answerSchema = z.object({ answer: z.enum(["A", "B", "not_sure"]) });

/** One run: which of two words, in this order, is on the clip. Returns the word, or null for "not sure". */
async function hears(gemini, audio, first, second) {
  const response = await gemini.models.generateContent({
    model: FLASH_MODEL,
    contents: [
      { inlineData: { mimeType: "audio/wav", data: audio } },
      {
        text: `This clip is one English word, said once by one speaker. Which word did you hear?
A: "${first}"
B: "${second}"
Judge only the sound in the clip. Answer "not_sure" if you can't tell them apart.`,
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(answerSchema),
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      abortSignal: AbortSignal.timeout(JUDGE_TIMEOUT_MS),
    },
  });
  const { answer } = answerSchema.parse(JSON.parse(response.text ?? "null"));
  return { A: first, B: second, not_sure: null }[answer];
}

/** Both orders must agree, so a habit of picking the first option can't pass for hearing. */
async function verdict(gemini, { word, partner }) {
  const audio = readFileSync(clipPath(word)).toString("base64");
  const [a, b] = [word, partner].sort();
  const first = await hears(gemini, audio, a, b);
  const second = await hears(gemini, audio, b, a);
  if (first === null || first !== second) return "not_sure";
  return first === word ? "right" : "wrong";
}

const percent = (count, total) => `${Math.round((count / total) * 100)}%`;

function summaryRow(label, results) {
  const count = (kind) => results.filter((result) => result.verdict === kind).length;
  const total = results.length;
  return `| ${label} | ${count("right")}/${total} (${percent(count("right"), total)}) | ${count("wrong")} | ${count("not_sure")} |`;
}

async function judge() {
  const key = process.env.GEMINI_API_KEY;
  if (!key)
    throw new Error("Set GEMINI_API_KEY first: a free-tier key in .env.trial, with --env-file=.env.trial.");
  const gemini = new GoogleGenAI({ apiKey: key });
  const words = wordList();
  const missing = words.filter(({ word }) => !existsSync(clipPath(word)));
  if (missing.length > 0)
    throw new Error(`Record these first: ${missing.map(({ word }) => word).join(", ")}`);
  const results = [];
  for (const entry of words) {
    const result = {
      ...entry,
      verdict: await verdict(gemini, entry).catch((error) => `error: ${error.message}`),
    };
    results.push(result);
    console.log(`${result.verdict.padEnd(9)} ${entry.word} (or ${entry.partner})`);
  }
  const right = results.filter((result) => result.verdict === "right").length;
  const pass = right / results.length >= PASS_RATE;
  const summary = `# Bloop sound test

${pass ? "PASS" : "FAIL"}: ${right} of ${results.length} heard right (needs ${Math.ceil(PASS_RATE * results.length)}).
"Wrong" means both runs agreed on the other word: in the game, Bloop would tell this speaker they said the word they
did not say.

| Contrast | Right | Wrong | Not sure |
| -------- | ----- | ----- | -------- |
${soundContrasts
  .map(({ id, label }) =>
    summaryRow(
      label,
      results.filter((result) => result.contrast === id),
    ),
  )
  .join("\n")}
${summaryRow("All", results)}

## Every clip

| Said | Partner | Verdict |
| ---- | ------- | ------- |
${results.map((result) => `| ${result.word} | ${result.partner} | ${result.verdict} |`).join("\n")}
`;
  writeFileSync(join(out, "summary.md"), summary);
  console.log(`\n${pass ? "PASS" : "FAIL"}: ${right}/${results.length}. Wrote ${join(out, "summary.md")}`);
}

const steps = { record, judge };
const step = steps[process.argv[2]];
if (!step) console.error("Say which step: record or judge.");
await step?.().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
