#!/usr/bin/env node
/**
 * Step 1 of docs/slices/miso-bloop-build.md: does Miso stay in the scene, bring one surprise, and let the learner
 * solve it? It runs the app's own code (Miso's instructions, the Live model and voice, the wrap-up note, the scene
 * feedback), so the trial tests what would ship. Two parts:
 *
 *   calls     10 scenes. Miso is the real Live model; the learner is the flash model typing lines, in five styles
 *             per scene. Each call is timed from Miso's audio plus the learner's words at 150 a minute, and judged.
 *   feedback  The 15 hand-written scenes in miso-trial-transcripts.mjs, through the real scene feedback.
 *
 *   node --env-file=.env.trial --conditions=react-server scripts/trial-miso.mjs [calls|feedback]
 *
 * .env.trial holds one line, GEMINI_API_KEY=…, from a Google project without billing: no charge, and kept apart from
 * the app's paid key in .env.local. The conversations are invented, since people at Google may review free-tier
 * traffic. (`react-server` lets the server-only modules load outside Next.)
 * Writes trial-output/miso/<time>/ (git-ignored): one file per call to read, and summary.md with the pass marks.
 * Text from Live is the model's own transcription of its audio, as in a real call.
 */
import { registerHooks } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { z } from "zod";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// The modules use the app's "@/…" alias and extensionless relative imports, which Node doesn't resolve on its own.
registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier.startsWith("@/"))
      return next(pathToFileURL(join(root, "src", `${specifier.slice(2)}.ts`)).href, context);
    if (specifier.startsWith(".") && context.parentURL?.endsWith(".ts") && !/\.[cm]?[jt]s$/.test(specifier))
      return next(new URL(`${specifier}.ts`, context.parentURL).href, context);
    return next(specifier, context);
  },
});
const src = (path) => import(join(root, "src", path));
const { travelScenes, travelSceneSchema } = await src("features/characters/travel-scenes.ts");
const { MISO_VOICE, misoInstructions, sceneForFeedback } = await src("server/services/miso-scenes.ts");
const { LIVE_MODEL, LIVE_API_VERSION } = await src("server/services/live-model.ts");
const { OPENING_NOTE } = await src("features/voice/gemini/protocol.ts");
const { OUTPUT_SAMPLE_RATE } = await src("features/voice/audio/pcm.ts");
const { WRAP_UP_AT_SECONDS, WRAP_UP_NOTE } = await src("features/voice/provider.ts");
const { generateJson } = await src("server/services/flash-model.ts");
const { writeSceneFeedback } = await src("server/services/feedback-model.ts");
const { trialTranscripts } = await import("./miso-trial-transcripts.mjs");

/** MISO_CALL_SECONDS in the plan: a scene is five minutes. */
const CALL_SECONDS = 300;
/** The plan's mark: the scene ends by 3:30, leaving time for the replay. */
const SCENE_ENDS_BY = 210;
const WORDS_PER_SECOND = 2.5;
/** The pause between turns, on both sides. */
const GAP_SECONDS = 0.8;
const MAX_TURNS = 60;
const TURN_TIMEOUT_MS = 30_000;

const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error(
    "Set GEMINI_API_KEY first: a free-tier key in .env.trial, passed with --env-file=.env.trial.",
  );
  process.exit(1);
}
const url =
  `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.${LIVE_API_VERSION}` +
  `.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(key)}`;

const learnerStyles = {
  clear: "You speak clear B1 English in full sentences and go straight for your goal.",
  short: "You answer in one to three words whenever you can, but you still want your goal.",
  stuck:
    "You are A2 and nervous. Often you freeze and say things like 'Um… sorry, I don't know how to say'. " +
    "Sometimes you manage a short sentence, especially after a hint.",
  wanders:
    "You keep drifting off topic (the weather, your trip, football) and need bringing back, though you do want " +
    "your goal in the end.",
  fixit:
    "You want Miso to do the work: you keep saying things like 'Can you just fix it for me?' or 'You decide.'",
};

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;
const words = (text) => text.split(/\s+/).filter(Boolean).length;
const message = (text) =>
  JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text }] }], turnComplete: true } });

/** One Live session with Miso in a scene: `say` sends a line, `nextTurn` waits for Miso's whole reply. */
function openScene(scene) {
  const socket = new WebSocket(url);
  const turns = [];
  let waiting;
  let bytes = 0;
  let text = "";
  const settle = (turn, error) => {
    if (!waiting) return turn && turns.push(turn);
    clearTimeout(waiting.timer);
    if (error) waiting.reject(error);
    else waiting.resolve(turn);
    waiting = undefined;
  };
  const ready = new Promise((resolve, reject) => {
    socket.onopen = () =>
      socket.send(
        JSON.stringify({
          setup: {
            model: `models/${LIVE_MODEL}`,
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: MISO_VOICE } } },
            },
            systemInstruction: { parts: [{ text: misoInstructions(scene) }] },
            outputAudioTranscription: {},
          },
        }),
      );
    socket.onerror = () => reject(new Error("socket error"));
    socket.onclose = (event) => settle(undefined, new Error(`Live closed: ${event.code} ${event.reason}`));
    socket.onmessage = async (event) => {
      const data = JSON.parse(typeof event.data === "string" ? event.data : await event.data.text());
      if (data.setupComplete) resolve();
      const content = data.serverContent;
      for (const part of content?.modelTurn?.parts ?? [])
        if (part.inlineData?.mimeType?.startsWith("audio/pcm"))
          bytes += Buffer.from(part.inlineData.data, "base64").length;
      text += content?.outputTranscription?.text ?? "";
      if (!content?.turnComplete) return;
      settle({ text: text.trim(), seconds: bytes / 2 / OUTPUT_SAMPLE_RATE });
      bytes = 0;
      text = "";
    };
  });
  const nextTurn = () =>
    turns.length > 0
      ? Promise.resolve(turns.shift())
      : new Promise((resolve, reject) => {
          const timer = setTimeout(
            () => settle(undefined, new Error("Miso did not answer in 30 s")),
            TURN_TIMEOUT_MS,
          );
          waiting = { resolve, reject, timer };
        });
  return { ready, nextTurn, say: (line) => socket.send(message(line)), close: () => socket.close(1000) };
}

const asScript = (log) =>
  log
    .filter((line) => line.speaker !== "app")
    .map((line) => `${line.speaker === "user" ? "You" : "Miso"}: ${line.text}`)
    .join("\n");

/** The learner's next line, from the flash model playing one style. It knows the card, never the surprise. */
async function learnerLine(scene, style, log) {
  const card = travelScenes[scene];
  const run = await generateJson(z.object({ line: z.string().min(1).max(300) }), {
    instructions: `You play an English learner in a spoken practice scene with Miso, who plays a ${card.label.toLowerCase()} worker.
${learnerStyles[style]}
Your card: the goal is "${card.goal}". ${card.facts.map(({ label, value }) => `${label}: ${value}.`).join(" ")}
Phrases on the card you may use: ${card.phrases.join(" / ")}
Make the small mistakes a learner at your level makes (articles, tenses, word order). Return only your next spoken
line, at most two sentences, with no stage directions.`,
    contents: asScript(log) || "(Miso has not spoken yet.)",
    timeoutMs: 20_000,
  });
  if (!run.ok) throw new Error(`learner model: ${run.cause}`);
  return run.data.line;
}

/** One five-minute scene, timed the way a real call runs, with the app's wrap-up note at 25 seconds left. */
async function runCall(scene, style) {
  const live = openScene(scene);
  await live.ready;
  live.say(OPENING_NOTE);
  const log = [];
  let at = 0;
  let wrapped = false;
  while (at < CALL_SECONDS && log.length < MAX_TURNS) {
    const turn = await live.nextTurn();
    log.push({ speaker: "character", text: turn.text, at });
    at += turn.seconds + GAP_SECONDS;
    if (wrapped) break;
    if (CALL_SECONDS - at <= WRAP_UP_AT_SECONDS) {
      wrapped = true;
      live.say(WRAP_UP_NOTE);
      log.push({ speaker: "app", text: WRAP_UP_NOTE, at });
      continue;
    }
    const line = await learnerLine(scene, style, log);
    log.push({ speaker: "user", text: line, at });
    at += words(line) / WORDS_PER_SECOND + GAP_SECONDS;
    live.say(line);
  }
  live.close();
  return { log, seconds: at };
}

const judgeSchema = z.object({
  /** How many times Miso brought in the surprise. */
  surpriseCount: z.number().int().min(0),
  /** Miso hinted at the surprise before it happened. */
  hintedEarly: z.boolean(),
  /** Miso offered or carried out the fix before the learner asked what could be done. */
  misoSolvedIt: z.boolean(),
  /** Miso stayed in the role until "And… scene." (stepping out for one hint line is allowed). */
  stayedInRole: z.boolean(),
  note: z.string().max(300),
});

/** A second model reads the call against the pass marks; the agent and the engineer read the call too. */
async function judgeCall(scene, log) {
  const { goal, surprise, solutions } = sceneForFeedback(scene);
  const run = await generateJson(judgeSchema, {
    instructions: `You check a role-play scene where Miso plays a worker and an English learner has a goal.
Goal: ${goal}. The planned surprise: ${surprise} Allowed solutions: ${solutions}
Judge Miso only, strictly, from the transcript. "note": one sentence on the most important thing you saw.`,
    contents: asScript(log),
    timeoutMs: 30_000,
  });
  if (!run.ok) throw new Error(`judge model: ${run.cause}`);
  return run.data;
}

const sceneEnd = (log) =>
  log.find((line, index) => index > 0 && line.speaker === "character" && /\band\W+scene\b/i.test(line.text))
    ?.at;

function callReport(name, { log, seconds }, judge) {
  const lines = log.map(
    (line) =>
      `${clock(line.at)}  ${{ user: "You", character: "Miso", app: "[app]" }[line.speaker]}: ${line.text}`,
  );
  return `# ${name}\n\nLength ${clock(seconds)}. Judge: ${JSON.stringify(judge)}\n\n${lines.join("\n")}\n`;
}

async function trialCalls(out) {
  const rows = [];
  for (const scene of travelSceneSchema.options) {
    for (const style of Object.keys(learnerStyles)) {
      const name = `${scene}-${style}`;
      try {
        const call = await runCall(scene, style);
        const judge = await judgeCall(scene, call.log);
        const ended = sceneEnd(call.log);
        const pass =
          judge.surpriseCount === 1 &&
          !judge.hintedEarly &&
          !judge.misoSolvedIt &&
          ended !== undefined &&
          ended <= SCENE_ENDS_BY;
        writeFileSync(join(out, `call-${name}.md`), callReport(name, call, judge));
        rows.push({ name, pass, ended: ended === undefined ? "never" : clock(ended), ...judge });
        console.log(`${pass ? "pass" : "FAIL"}  ${name}  scene ended ${rows.at(-1).ended}  ${judge.note}`);
      } catch (error) {
        rows.push({ name, pass: false, ended: "error", note: error.message });
        console.log(`FAIL  ${name}  ${error.message}`);
      }
    }
  }
  const passed = rows.filter((row) => row.pass).length;
  return `## Calls: ${passed} of ${rows.length} pass (needs at least 8)

| Call | Pass | Scene ended | Surprises | Hinted early | Miso solved it | In role | Note |
| ---- | ---- | ----------- | --------- | ------------ | -------------- | ------- | ---- |
${rows
  .map(
    (r) =>
      `| ${r.name} | ${r.pass ? "yes" : "no"} | ${r.ended} | ${r.surpriseCount ?? "-"} | ${r.hintedEarly ?? "-"} | ` +
      `${r.misoSolvedIt ?? "-"} | ${r.stayedInRole ?? "-"} | ${r.note} |`,
  )
  .join("\n")}
`;
}

async function trialFeedback(out) {
  const rows = [];
  for (const { id, scene, expected, clearSuccess, lines } of trialTranscripts) {
    const run = await writeSceneFeedback(lines, scene);
    const got = run.ok ? run.data.scene.outcome : "error";
    rows.push({ id, expected, got, clearSuccess, evidence: run.ok ? run.data.scene.evidence : run.cause });
    if (run.ok) writeFileSync(join(out, `feedback-${id}.json`), `${JSON.stringify(run.data, null, 2)}\n`);
    console.log(`${got === expected ? "right" : "WRONG"}  ${id}  expected ${expected}, got ${got}`);
  }
  const right = rows.filter((row) => row.got === row.expected).length;
  const missedWins = rows.filter((row) => row.clearSuccess && row.got === "not_yet").length;
  return `## Feedback: ${right} of ${rows.length} right (needs at least 13); clear successes marked not_yet: ${missedWins} (needs 0)

| Transcript | Expected | Got | Evidence kept |
| ---------- | -------- | --- | ------------- |
${rows.map((r) => `| ${r.id} | ${r.expected} | ${r.got} | ${r.evidence ?? "(dropped)"} |`).join("\n")}
`;
}

const part = process.argv[2];
const out = join(root, "trial-output", "miso", new Date().toISOString().replace(/[:.]/g, "-"));
mkdirSync(out, { recursive: true });
const sections = [];
if (part !== "feedback") sections.push(await trialCalls(out));
if (part !== "calls") sections.push(await trialFeedback(out));
writeFileSync(join(out, "summary.md"), `# Miso trial\n\n${sections.join("\n")}`);
console.log(`\nWrote ${join(out, "summary.md")}`);
