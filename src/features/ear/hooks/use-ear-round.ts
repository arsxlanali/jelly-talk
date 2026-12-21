"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  earClip,
  soundContrasts,
  type EarVoice,
  type SoundContrast,
} from "@/features/characters/sound-pairs";
import type { Mood } from "@/features/jelly/brain/expressions";
import { track } from "@/lib/analytics";
import {
  bloopMood,
  buildEarRound,
  earResult,
  missesInARow,
  type EarAnswer,
  type EarGo,
  type EarResult,
} from "../round";

/** After a right answer the next word comes on its own, once the "right" has been seen. */
const NEXT_AFTER_RIGHT_MS = 900;

export type EarStage =
  | { step: "picking" }
  | { step: "hearing"; go: EarGo; index: number; answer?: string }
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
  pick: (id: SoundContrast["id"]) => void;
  start: () => void;
  replay: () => void;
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
  return bloopMood(
    stage.answer === undefined ? { step: "listening", playing } : { step: "answered", answers },
  );
}

/** Plays one clip at a time; a new one stops the last. */
function usePlayer() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const play = useCallback((src: string) => {
    audio.current?.pause();
    const clip = new Audio(src);
    audio.current = clip;
    setFailed(false);
    setPlaying(true);
    clip.onended = () => setPlaying(false);
    clip.play().catch(() => {
      setPlaying(false);
      setFailed(true);
    });
  }, []);
  /** Fetches a clip ahead, so the next word plays the moment it is asked for. */
  const preload = useCallback((src: string) => {
    new Audio(src).preload = "auto";
  }, []);
  const stop = useCallback(() => {
    audio.current?.pause();
    setPlaying(false);
  }, []);
  useEffect(() => () => audio.current?.pause(), []);
  return { play, preload, stop, playing, failed };
}

export function useEarRound(): EarRound {
  const [contrast, setContrast] = useState<SoundContrast | undefined>(firstContrast);
  const [goes, setGoes] = useState<EarGo[]>([]);
  const [answers, setAnswers] = useState<EarAnswer[]>([]);
  const [stage, setStage] = useState<EarStage>({ step: "picking" });
  const player = usePlayer();
  const { play, preload } = player;
  const picked = contrast ?? soundContrasts[0];

  const hear = useCallback(
    (round: EarGo[], index: number) => {
      const go = round[index];
      if (!go) return;
      setStage({ step: "hearing", go, index });
      play(earClip(go.word, go.voice));
      const after = round[index + 1];
      if (after) preload(earClip(after.word, after.voice));
    },
    [play, preload],
  );

  const start = useCallback(() => {
    if (!picked) return;
    const round = buildEarRound(picked);
    setGoes(round);
    setAnswers([]);
    track("ear_round_started", { contrast: picked.id });
    hear(round, 0);
  }, [picked, hear]);

  const next = useCallback(() => {
    if (stage.step !== "hearing" || !picked) return;
    if (stage.index + 1 < goes.length) return hear(goes, stage.index + 1);
    const result = earResult(answers);
    track("ear_round_finished", { contrast: picked.id, right: result.right, of: result.of });
    setStage({ step: "result", result });
  }, [stage, goes, answers, picked, hear]);

  const answer = useCallback(
    (word: string) => {
      if (stage.step !== "hearing" || stage.answer !== undefined) return;
      setAnswers((done) => [...done, { go: stage.go, picked: word }]);
      setStage({ ...stage, answer: word });
    },
    [stage],
  );

  // A right answer moves on by itself; a wrong one waits, so the two words can be compared first.
  useEffect(() => {
    if (stage.step !== "hearing" || stage.answer !== stage.go.word) return;
    const timer = setTimeout(next, NEXT_AFTER_RIGHT_MS);
    return () => clearTimeout(timer);
  }, [stage, next]);

  if (!picked) throw new Error("sound-pairs.ts lists no contrasts");
  return {
    contrast: picked,
    stage,
    playFailed: player.failed,
    mood: moodNow(stage, answers, player.playing),
    missesInARow: missesInARow(answers),
    pick: (id) => setContrast(soundContrasts.find((option) => option.id === id)),
    start,
    replay: () => {
      if (stage.step === "hearing") player.play(earClip(stage.go.word, stage.go.voice));
    },
    answer,
    next,
    playWord: (word, voice) => player.play(earClip(word, voice)),
    stop: () => {
      player.stop();
      setStage({ step: "picking" });
    },
  };
}
