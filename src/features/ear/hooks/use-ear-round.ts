"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useBloopVoice } from "./use-bloop-voice";
import { useClipPlayer } from "./use-clip-player";
import {
  earClip,
  soundContrasts,
  type EarVoice,
  type SoundContrast,
} from "@/features/characters/sound-pairs";
import type { Mood } from "@/features/jelly/brain/expressions";
import { track } from "@/lib/analytics";
import { answerFeedback } from "../answer-feedback";
import {
  bloopMood,
  buildEarRound,
  earMarks,
  earResult,
  hitsInARow,
  missesInARow,
  type EarMark,
  type EarAnswer,
  type EarGo,
  type EarResult,
} from "../round";

/** After a right answer the next word comes on its own, once the "right" has been seen. */
const NEXT_AFTER_RIGHT_MS = 900;
/** The first word waits for Bloop to settle on his stage ("Get ready…"); the others get a breath ("Listen…"). */
const FIRST_WORD_AFTER_MS = 1500;
const NEXT_WORD_AFTER_MS = 600;
/** "Slower": the same clip at three quarters speed, as a learner would ask someone to say it again slowly. */
export const SLOW_RATE = 0.75;

export type EarStage =
  | { step: "picking" }
  /** `heard`: the word has played once, so it can be answered and replayed. Until then, "Get ready…". */
  | { step: "hearing"; go: EarGo; index: number; heard: boolean; answer?: string }
  | { step: "result"; result: EarResult };

export type EarRound = {
  contrast: SoundContrast;
  stage: EarStage;
  /** A clip would not play (missing, blocked, no sound device): the screen says so and offers to try again. */
  playFailed: boolean;
  /** Bloop's face for the moment: he listens with you, cheers a right answer, gets cross at a pair that tricks you. */
  mood: Mood | undefined;
  /** Wrong answers in a row, up to now: after a few, Bloop blames the words. */
  missesInARow: number;
  /** What Bloop is saying now, for his speech bubble. */
  bubble: { line: { text: string }; id: number } | undefined;
  /** Right answers in a row, up to now: the streak. */
  hitsInARow: number;
  /** Each answered go, right or wrong, in order: the progress bar. */
  marks: EarMark[];
  /** Loudness and brightness of Bloop's voice as it plays, read every frame: his mouth follows them. */
  voiceLevel: () => number;
  voiceTone: () => number;
  pick: (id: SoundContrast["id"]) => void;
  start: () => void;
  replay: () => void;
  replaySlowly: () => void;
  answer: (word: string) => void;
  next: () => void;
  playWord: (word: string, voice: EarVoice) => void;
  /** Ends the round (or leaves its result) and goes back to picking a pair. */
  stop: () => void;
};

const [firstContrast] = soundContrasts;

/** Picking a pair has no mood of its own: Bloop stays as the select shows him. */
function moodNow(stage: EarStage, answers: readonly EarAnswer[], playing: boolean): Mood | undefined {
  if (stage.step === "picking") return undefined;
  if (stage.step === "result") return bloopMood({ step: "result", result: stage.result });
  // Waiting for the word is listening too: ears up before it plays, not after.
  return bloopMood(
    stage.answer === undefined
      ? { step: "listening", playing: playing || !stage.heard }
      : { step: "answered", answers },
  );
}

type Player = ReturnType<typeof useClipPlayer>;

/**
 * Puts a go on screen, then plays its word after a pause: long enough on the first for Bloop to settle on his stage,
 * a breath on the rest. `cancel` drops a word still waiting (the round stopped).
 */
/**
 * Cues each word after a short pause, and never over Bloop: `quietFor` says how long he has been silent (negative
 * while he talks), and the word waits for the same pause after his last word (checked again when it is due, as a
 * clip can run longer than its guess).
 */
function useCuedWords(
  { play, preload }: Player,
  setStage: (stage: EarStage) => void,
  quietFor: () => number,
) {
  const cue = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(cue.current), []);
  const hear = useCallback(
    (round: EarGo[], index: number) => {
      const go = round[index];
      if (!go) return;
      clearTimeout(cue.current);
      // Fetched during the pause, so the word plays the moment it is due.
      preload(earClip(go.word, go.voice));
      setStage({ step: "hearing", go, index, heard: false });
      const due = () => {
        const settle = NEXT_WORD_AFTER_MS - quietFor();
        if (settle > 0) return void (cue.current = setTimeout(due, settle));
        setStage({ step: "hearing", go, index, heard: true });
        play(earClip(go.word, go.voice));
      };
      const pause = index === 0 ? FIRST_WORD_AFTER_MS : NEXT_WORD_AFTER_MS;
      cue.current = setTimeout(due, Math.max(pause, NEXT_WORD_AFTER_MS - quietFor()));
      const after = round[index + 1];
      if (after) preload(earClip(after.word, after.voice));
    },
    [play, preload, setStage, quietFor],
  );
  const cancel = useCallback(() => clearTimeout(cue.current), []);
  return { hear, cancel };
}

/** Words the learner asks to hear again: Bloop stops talking so each is heard on its own. */
function wordsOnRequest(stage: EarStage, { play }: Player, quiet: () => void) {
  const listen = (word: string, voice: EarVoice, rate?: number) => {
    quiet();
    play(earClip(word, voice), rate);
  };
  const heard = stage.step === "hearing" && stage.heard ? stage.go : undefined;
  return {
    replay: () => heard && listen(heard.word, heard.voice),
    replaySlowly: () => heard && listen(heard.word, heard.voice, SLOW_RATE),
    playWord: (word: string, voice: EarVoice) => listen(word, voice),
  };
}

/**
 * A right answer moves on by itself as soon as its "right" has been seen (Bloop's line stays up over the next word);
 * a wrong one waits, so the two words can be compared first.
 */
function useMoveOnWhenRight(stage: EarStage, next: () => void) {
  useEffect(() => {
    if (stage.step !== "hearing" || stage.answer !== stage.go.word) return;
    const timer = setTimeout(next, NEXT_AFTER_RIGHT_MS);
    return () => clearTimeout(timer);
  }, [stage, next]);
}

export function useEarRound(): EarRound {
  const [contrast, setContrast] = useState<SoundContrast | undefined>(firstContrast);
  const [goes, setGoes] = useState<EarGo[]>([]);
  const [answers, setAnswers] = useState<EarAnswer[]>([]);
  const [stage, setStage] = useState<EarStage>({ step: "picking" });
  const player = useClipPlayer();
  const { stop: stopWord } = player;
  // The functions, not the object: they keep their identity across renders, so the callbacks below do too.
  const { bubble, say, hush, forget, quiet, quietFor, voiceLevel, voiceTone } = useBloopVoice();
  const { hear, cancel } = useCuedWords(player, setStage, quietFor);
  const picked = contrast ?? soundContrasts[0];

  const start = useCallback(() => {
    if (!picked) return;
    const round = buildEarRound(picked);
    setGoes(round);
    setAnswers([]);
    track("ear_round_started", { contrast: picked.id });
    forget();
    // Bloop opens the round; the first word never plays over him.
    say({ step: "start" });
    hear(round, 0);
  }, [picked, hear, forget, say]);

  const next = useCallback(() => {
    if (stage.step !== "hearing" || !picked) return;
    // After a miss "Next word" cuts his tip short; after a right answer his line keeps going over the cue.
    if (stage.answer !== stage.go.word) {
      hush();
      stopWord();
    }
    if (stage.index + 1 < goes.length) return hear(goes, stage.index + 1);
    const result = earResult(answers);
    track("ear_round_finished", { contrast: picked.id, right: result.right, of: result.of });
    setStage({ step: "result", result });
    say({ step: "result", right: result.right, of: result.of });
  }, [stage, goes, answers, picked, hear, hush, say, stopWord]);

  const answer = useCallback(
    (word: string) => {
      if (stage.step !== "hearing" || !stage.heard || stage.answer !== undefined || !picked) return;
      const done = [...answers, { go: stage.go, picked: word }];
      const right = word === stage.go.word;
      setAnswers(done);
      // A quick answer can come before the word has ended: Bloop never talks over it.
      stopWord();
      answerFeedback(right);
      setStage({ ...stage, answer: word });
      say({
        step: "answered",
        right,
        hitsInARow: hitsInARow(done),
        missesInARow: missesInARow(done),
        contrast: picked.id,
      });
    },
    [stage, answers, picked, say, stopWord],
  );
  useMoveOnWhenRight(stage, next);

  if (!picked) throw new Error("sound-pairs.ts lists no contrasts");
  return {
    contrast: picked,
    stage,
    bubble,
    playFailed: player.failed,
    mood: moodNow(stage, answers, player.playing),
    missesInARow: missesInARow(answers),
    hitsInARow: hitsInARow(answers),
    marks: earMarks(answers),
    voiceLevel,
    voiceTone,
    pick: (id) => setContrast(soundContrasts.find((option) => option.id === id)),
    start,
    ...wordsOnRequest(stage, player, quiet),
    answer,
    next,
    stop: () => {
      cancel();
      hush();
      stopWord();
      setStage({ step: "picking" });
    },
  };
}
