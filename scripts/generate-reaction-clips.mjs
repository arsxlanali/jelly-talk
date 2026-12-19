#!/usr/bin/env node
/**
 * One-off: speaks every touch reaction line in src/features/characters/reactions.ts in the character's own call
 * voice, so a poke outside a call sounds like the same character you talk to. Writes small AAC files into
 * public/audio/<character>/ (committed; the app never calls TTS at runtime). Skips clips that already exist;
 * pass --force to redo them.
 *
 *   GEMINI_API_KEY=… node scripts/generate-reaction-clips.mjs
 *
 * Model and request shape: https://ai.google.dev/gemini-api/docs/speech-generation (Interactions API, v1beta,
 * unary responses are a 24 kHz mono 16-bit WAV). Conversion uses macOS's built-in afconvert.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MODEL = "gemini-3.8-flash-tts";
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
/** The same voices the live calls use (src/server/services/character-prompts.ts). */
const VOICES = { pip: "Puck" };
const STYLE = {
  pip: "a cheeky little gremlin reacting on the spot: quick, playful, mock-offended, never mean",
};

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { reactionLines } = await import(join(root, "src/features/characters/reactions.ts"));
const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error("Set GEMINI_API_KEY in the environment first.");
  process.exit(1);
}
const force = process.argv.includes("--force");
const scratch = mkdtempSync(join(tmpdir(), "reaction-clips-"));

/** The base64 audio in an Interactions response: the audio part of the model's output step. */
function audioOf(body) {
  for (const step of body.steps ?? []) {
    for (const part of step.content ?? []) {
      if (part.type === "audio" && typeof part.data === "string") return part.data;
    }
  }
  return body.output_audio?.data;
}

async function speak(character, text) {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "x-goog-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      input: [
        {
          type: "user_input",
          content: [
            { type: "text", text, annotations: [{ type: "speech_metadata", style: STYLE[character] }] },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: { speech_config: [{ voice: VOICES[character] }] },
    }),
  });
  if (!response.ok) throw new Error(`TTS failed (${response.status}): ${await response.text()}`);
  const audio = audioOf(await response.json());
  if (!audio) throw new Error("TTS response had no audio part");
  return Buffer.from(audio, "base64");
}

for (const [character, reactions] of Object.entries(reactionLines)) {
  for (const { text, clip } of Object.values(reactions).flat()) {
    const out = join(root, "public", clip);
    if (existsSync(out) && !force) continue;
    const wav = join(scratch, "clip.wav");
    writeFileSync(wav, await speak(character, text));
    mkdirSync(dirname(out), { recursive: true });
    execFileSync("afconvert", ["-f", "m4af", "-d", "aac", "-b", "48000", wav, out]);
    console.log(`${clip}  "${text}"`);
  }
}
