#!/usr/bin/env node
/**
 * One-off: speaks every touch reaction line in src/features/characters/reactions.ts through the same Gemini Live
 * model, voice and character prompt as a call, so a poke outside a call sounds like the character you talk to; and
 * Bloop's Ear round lines (src/features/characters/ear-lines.ts) in his own voice. Bloop takes no calls, so his voice
 * and persona live here, the only place that speaks for him.
 * (A text-to-speech model with the same voice name did not: the two models have separate voice libraries.
 * DEVLOG 2026-12-20.) Writes small AAC files into public/audio/<character>/ and public/audio/bloop/ear/ (committed; the app never generates
 * speech at runtime). Skips clips that already exist; pass --force to redo them.
 *
 *   GEMINI_API_KEY=… node --conditions=react-server scripts/generate-reaction-clips.mjs --force
 *   GEMINI_API_KEY=… node --conditions=react-server scripts/generate-reaction-clips.mjs --only=bloop
 *
 * (`react-server` lets the server-only prompt module load outside Next.) Live has no "read this exactly" mode, so
 * each clip's own transcript is compared with the line and the clip is retried when they differ.
 * Wire format: https://ai.google.dev/gemini-api/docs/live-api (BidiGenerateContent over WebSocket, 24 kHz PCM out).
 * Conversion uses macOS's built-in afconvert.
 */
import { execFileSync } from "node:child_process";
import { registerHooks } from "node:module";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// The modules use the app's "@/…" alias (tsconfig paths), which Node doesn't know: point it at src/*.ts.
registerHooks({
  resolve: (specifier, context, next) =>
    specifier.startsWith("@/")
      ? next(pathToFileURL(join(root, "src", `${specifier.slice(2)}.ts`)).href, context)
      : next(specifier, context),
});
const { reactionLines } = await import(join(root, "src/features/characters/reactions.ts"));
const { earLines } = await import(join(root, "src/features/characters/ear-lines.ts"));
const { characterPrompts, characterVoices } = await import(
  join(root, "src/server/services/character-prompts.ts")
);
const { LIVE_MODEL, LIVE_API_VERSION } = await import(join(root, "src/server/services/live-model.ts"));

const ATTEMPTS = 3;
const TIMEOUT_MS = 20_000;
const SAMPLE_RATE = 24_000;

const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error("Set GEMINI_API_KEY in the environment first.");
  process.exit(1);
}
const force = process.argv.includes("--force");
const scratch = mkdtempSync(join(tmpdir(), "reaction-clips-"));
const url =
  `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.${LIVE_API_VERSION}` +
  `.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(key)}`;

/** Playful and quick, and not Pip's (Puck), Sterling's (Charon) or a voice that reads the Ear round's words. */
const BLOOP_VOICE = "Fenrir";
const bloopPersona = `You are Bloop, a wide, lime-green jelly bean who trains English learners' ears in a listening game:
two words that sound alike, like ship and sheep, or light and right. You are playful, quick and a little cheeky, never
mean: you tease the words, never the learner. Speak clear, natural English at an easy pace, with real energy, like a
friendly game-show sidekick.`;

const sayExactly = "Say that line word for word, in character, then stop. Add nothing, change nothing.";

/** The call's prompt, plus what this session is for: one line, word for word, then nothing. */
const reactionPrompt = (character) => `${characterPrompts[character]}

Right now you are not on a call. Someone just touched you on the screen, and each message is the exact line you
blurt out in reaction. ${sayExactly}`;

const bloopPrompt = `${bloopPersona}

Right now the learner is playing your listening game, and each message is the exact line you say to them out loud.
${sayExactly}`;

/** Every clip to record: its line, where it goes, and who says it. */
const clips = [
  ...Object.entries(reactionLines).flatMap(([character, reactions]) =>
    Object.values(reactions)
      .flat()
      .map((line) => ({ ...line, voice: characterVoices[character], prompt: reactionPrompt(character) })),
  ),
  ...[earLines.start, Object.values(earLines.tips), earLines.jabs, earLines.ganging, earLines.right]
    .concat([Object.values(earLines.streak), Object.values(earLines.result)])
    .flat(2)
    .map((line) => ({ ...line, voice: BLOOP_VOICE, prompt: bloopPrompt })),
];

/** One Live session that says one line; resolves to its PCM audio and what the model says it said. */
function say({ voice, prompt, text: line }) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    const chunks = [];
    let heard = "";
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error("timed out"));
    }, TIMEOUT_MS);
    socket.onopen = () =>
      socket.send(
        JSON.stringify({
          setup: {
            model: `models/${LIVE_MODEL}`,
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
              },
            },
            systemInstruction: { parts: [{ text: prompt }] },
            outputAudioTranscription: {},
          },
        }),
      );
    socket.onmessage = async (event) => {
      const raw = typeof event.data === "string" ? event.data : await event.data.text();
      const message = JSON.parse(raw);
      if (message.setupComplete) {
        socket.send(
          JSON.stringify({
            clientContent: {
              turns: [{ role: "user", parts: [{ text: `Say exactly: "${line}"` }] }],
              turnComplete: true,
            },
          }),
        );
      }
      const content = message.serverContent;
      for (const part of content?.modelTurn?.parts ?? []) {
        if (part.inlineData?.mimeType.startsWith("audio/pcm"))
          chunks.push(Buffer.from(part.inlineData.data, "base64"));
      }
      heard += content?.outputTranscription?.text ?? "";
      if (content?.turnComplete) {
        clearTimeout(timer);
        socket.close();
        resolve({ pcm: Buffer.concat(chunks), heard });
      }
    };
    socket.onerror = () => reject(new Error("socket error"));
    socket.onclose = (event) => {
      clearTimeout(timer);
      if (event.code !== 1000 && event.code !== 1005)
        reject(new Error(`closed ${event.code} ${event.reason}`));
    };
  });
}

/** 16-bit mono PCM in a WAV header, for afconvert. */
function wav(pcm) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/**
 * Letters and digits only, with stretched letters collapsed, so "Ow! Rude." matches "ow rude" and the transcript's
 * own spelling of a sound ("Wheeee", "Mmph") matches the line's ("Wheee!", "Mmmph!").
 */
const normal = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/([a-z])\1+/g, "$1")
    .trim();

/** Edits needed to turn one string into the other (Levenshtein). */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** The clip says the line: close enough that only a sound's spelling differs, never a word added or dropped. */
const saysLine = (heard, text) => {
  const [a, b] = [normal(heard), normal(text)];
  return distance(a, b) <= Math.max(2, Math.round(b.length * 0.15));
};

const failed = [];
const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice("--only=".length);
for (const line of clips) {
  const { text, clip } = line;
  if (only && !clip.startsWith(`/audio/${only}/`)) continue;
  const out = join(root, "public", clip);
  if (existsSync(out) && !force) continue;
  let done = false;
  for (let attempt = 1; attempt <= ATTEMPTS && !done; attempt++) {
    try {
      const { pcm, heard } = await say(line);
      if (!saysLine(heard, text)) {
        const seconds = (pcm.length / 2 / SAMPLE_RATE).toFixed(1);
        console.log(`  retry ${attempt}: said "${heard.trim()}" (${seconds}s of audio) for "${text}"`);
        continue;
      }
      const file = join(scratch, "clip.wav");
      writeFileSync(file, wav(pcm));
      mkdirSync(dirname(out), { recursive: true });
      execFileSync("afconvert", ["-f", "m4af", "-d", "aac", "-b", "48000", file, out]);
      console.log(`${clip}  "${text}"`);
      done = true;
    } catch (error) {
      console.log(`  retry ${attempt}: ${error.message}`);
    }
  }
  if (!done) failed.push(`${clip}  "${text}"`);
}
if (failed.length > 0) {
  console.error(
    `\nKept the old clip for these (the model would not say them word for word):\n${failed.join("\n")}`,
  );
  process.exit(1);
}
