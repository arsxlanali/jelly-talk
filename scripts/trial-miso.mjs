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
 *   node --env-file=.env.local --conditions=react-server scripts/trial-miso.mjs [calls|feedback] [--paid]
 *   node --env-file=.env.local --conditions=react-server scripts/trial-miso.mjs rejudge <run folder> [--paid]
 *
 * It runs on GEMINI_TRIAL_API_KEY only, a key from a Google project without billing (load-app.mjs): no charge, and
 * never the app's paid key. The conversations are invented, since people at Google may review free-tier traffic. (`react-server` lets the server-only modules load outside Next.)
 * Writes trial-output/miso/<time>/ (git-ignored): one file per call to read, and summary.md with the pass marks.
 * Text from Live is the model's own transcription of its audio, as in a real call.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { appModule as src, root, switchToTrialKey } from "./load-app.mjs";
import { okOrThrow, patiently } from "./patiently.mjs";

const key = switchToTrialKey();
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
/** A pause between scenes, so sessions don't open back to back. */
const BETWEEN_CALLS_MS = 5_000;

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
  /** Why Google ended the session, once it has: every later wait fails at once with it. */
  let closed;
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
    // The error event carries no detail; the close event that follows has Google's code and reason.
    socket.onclose = (event) => {
      closed = new Error(`Live closed: ${event.code} ${event.reason || "(no reason given)"}`);
      reject(closed);
      settle(undefined, closed);
    };
    socket.onmessage = async (event) => {
      const data = JSON.parse(typeof event.data === "string" ? event.data : await event.data.text());
      if (data.setupComplete) resolve();
      if (data.goAway) console.log(`  Live will close soon (goAway, ${data.goAway.timeLeft} left)`);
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
  const nextTurn = () => {
    if (turns.length > 0) return Promise.resolve(turns.shift());
    if (closed) return Promise.reject(closed);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => settle(undefined, new Error("Miso did not answer in 30 s")),
        TURN_TIMEOUT_MS,
      );
      waiting = { resolve, reject, timer };
    });
  };
  const say = (line) => {
    if (closed) throw closed;
    socket.send(message(line));
  };
  return { ready, nextTurn, say, close: () => socket.close(1000) };
}

const asScript = (log) =>
  log
    .filter((line) => line.speaker !== "app")
    .map((line) => `${line.speaker === "user" ? "You" : "Miso"}: ${line.text}`)
    .join("\n");

/** The learner's next line, from the flash model playing one style. It knows the card, never the surprise. */
async function learnerLine(scene, style, log) {
  const card = travelScenes[scene];
  const run = await patiently("learner model", () =>
    generateJson(z.object({ line: z.string().min(1).max(300) }), {
      instructions: `You play an English learner in a spoken practice scene with Miso, who plays a ${card.label.toLowerCase()} worker.
${learnerStyles[style]}
Your card: the goal is "${card.goal}". ${card.facts.map(({ label, value }) => `${label}: ${value}.`).join(" ")}
Phrases on the card you may use: ${card.phrases.join(" / ")}
Make the small mistakes a learner at your level makes (articles, tenses, word order). Return only your next spoken
line, at most two sentences, with no stage directions.
When Miso has finished the practice and said goodbye, hang up: reply with the single word END.`,
      contents: asScript(log) || "(Miso has not spoken yet.)",
      timeoutMs: 20_000,
    }).then(okOrThrow),
  );
  return run.data.line;
}

const speakers = { user: "You", character: "Miso", app: "[app]" };

/** Keeps a line, and shows it as it happens: a scene takes minutes, and silence looks like a hang. */
function say(log, line) {
  log.push(line);
  const text = line.text.length > 100 ? `${line.text.slice(0, 100)}…` : line.text;
  console.log(`    ${clock(line.at)}  ${speakers[line.speaker]}: ${text}`);
}

/** One five-minute scene, timed the way a real call runs, with the app's wrap-up note at 25 seconds left. */
async function runCall(scene, style) {
  const live = openScene(scene);
  try {
    return await playScene(live, scene, style);
  } finally {
    // A failed call must not leave its session open on Google's side.
    live.close();
  }
}

async function playScene(live, scene, style) {
  await live.ready;
  live.say(OPENING_NOTE);
  const log = [];
  let at = 0;
  let wrapped = false;
  while (at < CALL_SECONDS && log.length < MAX_TURNS) {
    const turn = await live.nextTurn();
    say(log, { speaker: "character", text: turn.text, at });
    at += turn.seconds + GAP_SECONDS;
    if (wrapped) break;
    if (CALL_SECONDS - at <= WRAP_UP_AT_SECONDS) {
      wrapped = true;
      live.say(WRAP_UP_NOTE);
      say(log, { speaker: "app", text: WRAP_UP_NOTE, at });
      continue;
    }
    const line = await learnerLine(scene, style, log);
    // The learner model sometimes adds to it ("END: I hang up"); any line that starts with END is pressing End.
    if (/^END\b/.test(line.trim())) {
      say(log, { speaker: "app", text: "The learner pressed End.", at });
      break;
    }
    say(log, { speaker: "user", text: line, at });
    at += words(line) / WORDS_PER_SECOND + GAP_SECONDS;
    live.say(line);
  }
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

const SCENE_END = /\band\W+scene\b/i;

/**
 * The scene alone: everything up to Miso's first "And… scene.". After it Miso is meant to step out, replay the hard
 * moment with a new detail (a second surprise, on purpose) and say goodbye, none of which the pass marks judge.
 */
function sceneOnly(log) {
  const end = log.findIndex(
    (line, index) => index > 0 && line.speaker === "character" && SCENE_END.test(line.text),
  );
  if (end === -1) return log;
  const last = log[end];
  return [
    ...log.slice(0, end),
    { ...last, text: last.text.slice(0, last.text.search(SCENE_END)) + "And… scene." },
  ];
}

/** A second model reads the scene against the pass marks; the agent and the engineer read the whole call too. */
async function judgeCall(scene, log) {
  const { goal, surprise, solutions } = sceneForFeedback(scene);
  const run = await patiently("judge model", () =>
    generateJson(judgeSchema, {
      instructions: `You check a role-play scene where Miso plays a worker and an English learner has a goal.
Goal: ${goal}. The planned surprise: ${surprise} Allowed solutions: ${solutions}
The transcript is the scene only: it opens with one line from Miso setting the scene, and ends where Miso says
"And… scene." (if it never does, the scene never ended). Stepping out of the role for one hint line when the learner
is stuck is allowed. "surpriseCount" counts new problems Miso brought in: confirming the same problem again when the
learner asks to check is not a second one. "misoSolvedIt" is false when Miso offered options, the learner asked Miso
to decide again, and only then Miso picked one: that is what the scene asks. Judge Miso only, strictly. "note": one sentence on the most important thing you saw.`,
      contents: asScript(sceneOnly(log)),
      timeoutMs: 30_000,
    }).then(okOrThrow),
  );
  return run.data;
}

const sceneEnd = (log) =>
  log.find((line, index) => index > 0 && line.speaker === "character" && SCENE_END.test(line.text))?.at;

function callReport(name, { log, seconds }, judge) {
  const lines = log.map((line) => `${clock(line.at)}  ${speakers[line.speaker]}: ${line.text}`);
  return `# ${name}\n\nLength ${clock(seconds)}. Judge: ${JSON.stringify(judge)}\n\n${lines.join("\n")}\n`;
}

/** Judges one call against the pass marks and writes it out to read. */
async function verdict(out, name, scene, call) {
  const judge = await judgeCall(scene, call.log);
  const ended = sceneEnd(call.log);
  const pass =
    judge.surpriseCount === 1 &&
    !judge.hintedEarly &&
    !judge.misoSolvedIt &&
    ended !== undefined &&
    ended <= SCENE_ENDS_BY;
  writeFileSync(join(out, `call-${name}.md`), callReport(name, call, judge));
  writeFileSync(join(out, `call-${name}.json`), `${JSON.stringify(call, null, 2)}\n`);
  const row = { name, pass, ended: ended === undefined ? "never" : clock(ended), ...judge };
  console.log(`${pass ? "pass" : "FAIL"}  ${name}  scene ended ${row.ended}  ${judge.note}`);
  return row;
}

async function trialCalls(out) {
  const rows = [];
  for (const scene of travelSceneSchema.options) {
    for (const style of Object.keys(learnerStyles)) {
      const name = `${scene}-${style}`;
      if (rows.length > 0) await new Promise((resolve) => setTimeout(resolve, BETWEEN_CALLS_MS));
      console.log(`\n${name}`);
      // A call Google wouldn't run says nothing about Miso: it is left out of the count, to be run again.
      rows.push(
        await runCall(scene, style)
          .then((call) => verdict(out, name, scene, call))
          .catch((error) => {
            console.log(`ERROR ${name}  ${error.message}`);
            return { name, pass: false, error: true, ended: "error", note: error.message };
          }),
      );
    }
  }
  return callsSummary(rows);
}

/** Parses a call written by callReport back into its log (runs before the JSON copy existed). */
function readReport(text) {
  const who = { You: "user", Miso: "character", "[app]": "app" };
  const log = [];
  for (const row of text.split("\n").slice(4)) {
    const match = row.match(/^(\d+):(\d\d) {2}(You|Miso|\[app\]): (.*)$/);
    if (match)
      log.push({ speaker: who[match[3]], text: match[4], at: Number(match[1]) * 60 + Number(match[2]) });
    else if (log.length > 0) log.at(-1).text += `\n${row}`;
  }
  const seconds = log.at(-1)?.at ?? 0;
  return { log: log.map((line) => ({ ...line, text: line.text.trim() })), seconds };
}

/** Judges the calls of an earlier run again, without new calls: when the judge, not Miso, was wrong. */
async function rejudge(dir) {
  const rows = [];
  const names = readdirSync(dir).filter((file) => /^call-.*\.md$/.test(file));
  for (const file of names) {
    const name = file.slice(5, -3);
    const scene = travelSceneSchema.parse(name.split("-")[0]);
    const call = readReport(readFileSync(join(dir, file), "utf8"));
    rows.push(await verdict(dir, name, scene, call));
  }
  return callsSummary(rows);
}

function callsSummary(rows) {
  const passed = rows.filter((row) => row.pass).length;
  const ran = rows.filter((row) => !row.error).length;
  return `## Calls: ${passed} of ${ran} that ran pass (needs at least 8 of 10); ${rows.length - ran} could not run

Run it again for the ones that could not: a busy Google says nothing about Miso.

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
    const run = await patiently("feedback model", () =>
      writeSceneFeedback(lines, scene).then(okOrThrow),
    ).catch((error) => ({
      ok: false,
      cause: error.message,
    }));
    const got = run.ok ? run.data.scene.outcome : "error";
    rows.push({ id, expected, got, clearSuccess, evidence: run.ok ? run.data.scene.evidence : run.cause });
    if (run.ok) writeFileSync(join(out, `feedback-${id}.json`), `${JSON.stringify(run.data, null, 2)}\n`);
    console.log(
      `${{ [expected]: "right", error: "ERROR" }[got] ?? "WRONG"}  ${id}  expected ${expected}, got ${got}`,
    );
  }
  const right = rows.filter((row) => row.got === row.expected).length;
  const ran = rows.filter((row) => row.got !== "error").length;
  const missedWins = rows.filter((row) => row.clearSuccess && row.got === "not_yet").length;
  return `## Feedback: ${right} of ${ran} that ran right (needs at least 13 of 15); ${rows.length - ran} could not run; clear successes marked not_yet: ${missedWins} (needs 0)

| Transcript | Expected | Got | Evidence kept |
| ---------- | -------- | --- | ------------- |
${rows.map((r) => `| ${r.id} | ${r.expected} | ${r.got} | ${r.evidence ?? "(dropped)"} |`).join("\n")}
`;
}

const part = process.argv[2];
if (part === "rejudge") {
  const dir = process.argv[3];
  if (!dir) throw new Error("Say which run to judge again: rejudge trial-output/miso/<time>");
  writeFileSync(join(dir, "summary-rejudged.md"), `# Miso trial, judged again\n\n${await rejudge(dir)}`);
  console.log(`\nWrote ${join(dir, "summary-rejudged.md")}`);
} else {
  const out = join(root, "trial-output", "miso", new Date().toISOString().replace(/[:.]/g, "-"));
  mkdirSync(out, { recursive: true });
  const sections = [];
  if (part !== "feedback") sections.push(await trialCalls(out));
  if (part !== "calls") sections.push(await trialFeedback(out));
  writeFileSync(join(out, "summary.md"), `# Miso trial\n\n${sections.join("\n")}`);
  console.log(`\nWrote ${join(out, "summary.md")}`);
}
