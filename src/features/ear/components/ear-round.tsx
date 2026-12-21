"use client";

import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { choiceChipClass } from "@/components/ui/choice-chip";
import { Offer } from "@/components/ui/offer";
import {
  EAR_PAIRS_PER_CONTRAST,
  earVoices,
  soundContrasts,
  type EarVoice,
} from "@/features/characters/sound-pairs";
import { CheckIcon, CloseIcon, SoundIcon } from "@/components/ui/icons";
import type { EarRound, EarStage } from "../hooks/use-ear-round";
import { EAR_GOES, GRUMPY_AFTER_MISSES, STREAK_FROM, type EarMark, type EarResult } from "../round";

/** Under Bloop in the character select: pick a pair of sounds and start. */
export function EarRoundPicker({ round }: { round: EarRound }) {
  return (
    <Offer
      action={
        <div className="flex flex-col items-center gap-5">
          <div role="group" aria-label="Which sounds" className="flex flex-wrap justify-center gap-2">
            {soundContrasts.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={round.contrast.id === id}
                data-chosen={round.contrast.id === id || undefined}
                className={choiceChipClass}
                onClick={() => round.pick(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <Button size="lg" onClick={round.start}>
            Start listening
          </Button>
        </div>
      }
      note={`${EAR_GOES} words from ${EAR_PAIRS_PER_CONTRAST} pairs, in ${earVoices.length} voices. Turn your sound on.`}
    />
  );
}

type Hearing = Extract<EarStage, { step: "hearing" }>;

const missedWord = ({ go, answer }: Hearing) => answer !== undefined && answer !== go.word;

/**
 * The round on its own stage, as a call is: one go at a time in the thumb zone, then the result. Sixteen words, then
 * what got mixed up.
 */
export function EarRoundPlay({ round }: { round: EarRound }) {
  const { stage } = round;
  if (stage.step === "result") return <RoundResult round={round} result={stage.result} />;
  if (stage.step === "hearing") return <Go round={round} stage={stage} />;
  return null;
}

/** What the header says under Bloop's name: the pair, and how far into the round as a bar. */
export function earProgress({ stage, contrast, marks }: EarRound): { line: string; meter: ReactNode } {
  const meter = stage.step === "hearing" ? <EarProgressBar marks={marks} index={stage.index} /> : undefined;
  return { line: contrast.label, meter };
}

/** One step per word: green or red once answered, ink for the one playing now. Read out as "Word 3 of 16". */
function EarProgressBar({ marks, index }: { marks: readonly EarMark[]; index: number }) {
  const text = `Word ${index + 1} of ${EAR_GOES}`;
  return (
    <div className="mt-2 flex w-56 flex-col items-center">
      <div
        role="progressbar"
        aria-label="Round"
        aria-valuemin={1}
        aria-valuemax={EAR_GOES}
        aria-valuenow={index + 1}
        aria-valuetext={text}
        className="flex w-full gap-1"
      >
        {Array.from({ length: EAR_GOES }, (_, step) => (
          <span
            key={step}
            className="progress-step"
            data-mark={marks[step] ?? (step === index ? "now" : undefined)}
          />
        ))}
      </div>
      <p aria-live="polite" className="sr-only">
        {text}
      </p>
    </div>
  );
}

/**
 * 1 and 2 answer (after a miss they play the two words), R hears the word again and S slower, N moves on after a
 * miss, Escape stops, as it ends a call. Letters, so Space and Enter keep clicking the focused button.
 */
function useGoKeys(round: EarRound, stage: Hearing) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const option = { "1": stage.go.options[0], "2": stage.go.options[1] }[event.key];
      if (option) tapWord(round, stage, option);
      else if (event.key === "r") round.replay();
      else if (event.key === "s") round.replaySlowly();
      else if (event.key === "n" && missedWord(stage)) round.next();
      else if (event.key === "Escape") round.stop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [round, stage]);
}

/** Before an answer a word button answers; after a miss it plays that word in the same voice, to compare. */
function tapWord(round: EarRound, stage: Hearing, word: string) {
  if (missedWord(stage)) round.playWord(word, stage.go.voice);
  else round.answer(word);
}

/** How a word's button shows the answer: the right word green, a wrong pick red, the rest as they were. */
function answerMark({ go, answer }: Hearing, word: string): EarMark | undefined {
  if (answer === undefined) return undefined;
  if (word === go.word) return "right";
  return word === answer ? "wrong" : undefined;
}

/** A tick or a cross once answered (after a miss both words carry one, and both play when tapped). */
function AnswerIcon({ mark }: { mark: EarMark | undefined }) {
  if (mark === "right") return <CheckIcon />;
  return mark === "wrong" ? <CloseIcon /> : null;
}

/** How an answer reads above the words: a tinted strip in its colour, with the same tick or cross as the button. */
const strip = "flex items-center gap-2 rounded-full px-4 py-1.5 font-semibold text-pretty";

type StatusProps = { stage: Hearing; playFailed: boolean; missesInARow: number; hitsInARow: number };

/** One line above the words: the question, or how the answer went. A miss says how to compare, not a card. */
function GoStatus({ stage, playFailed, missesInARow, hitsInARow }: StatusProps) {
  const { go, answer } = stage;
  if (!stage.heard)
    return <p className="font-semibold text-world-muted">{stage.index === 0 ? "Get ready…" : "Listen…"}</p>;
  if (playFailed)
    return (
      <p role="alert" className="font-semibold text-pretty">
        That word didn’t play. Check your sound is on, then try again.
      </p>
    );
  if (answer === go.word)
    return (
      <p className={`${strip} bg-success/10 text-success`}>
        <CheckIcon />
        Right, “{go.word}”.
        {hitsInARow >= STREAK_FROM && (
          <span className="pop-in rounded-full bg-success px-3 py-0.5 text-sm text-white">
            {hitsInARow} in a row
          </span>
        )}
      </p>
    );
  if (answer !== undefined)
    return (
      <p className={`${strip} bg-danger/10 text-danger`}>
        <CloseIcon />
        <span>
          {missesInARow >= GRUMPY_AFTER_MISSES && "These two are sneaky. "}That was “{go.word}”. Tap each to
          hear the difference.
        </span>
      </p>
    );
  return <p className="font-semibold">Which word did you hear?</p>;
}

/**
 * One go, the same height in every state so nothing under Bloop jumps: the status line, the two words, one action.
 */
function Go({ round, stage }: { round: EarRound; stage: Hearing }) {
  useGoKeys(round, stage);
  const { go, index, answer } = stage;
  const missed = missedWord(stage);
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4 text-center">
      <div aria-live="polite" className="flex min-h-12 items-center">
        <GoStatus
          stage={stage}
          playFailed={round.playFailed}
          missesInARow={round.missesInARow}
          hitsInARow={round.hitsInARow}
        />
      </div>
      <div role="group" aria-label="Which word did you hear?" className="grid w-full grid-cols-2 gap-3">
        {go.options.map((word, key) => (
          <Button
            key={word}
            kind="pale"
            size="lg"
            aria-keyshortcuts={String(key + 1)}
            aria-label={missed ? `Hear “${word}”` : undefined}
            data-answer={answerMark(stage, word)}
            disabled={!stage.heard || (answer !== undefined && !missed)}
            className="font-display text-2xl"
            onClick={() => tapWord(round, stage, word)}
          >
            <AnswerIcon mark={answerMark(stage, word)} />
            {word}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {missed ? (
          <Button aria-keyshortcuts="n" onClick={round.next}>
            {index + 1 < EAR_GOES ? "Next word" : "See how you did"}
          </Button>
        ) : (
          <>
            <Button
              kind="quiet"
              aria-keyshortcuts="r"
              aria-label={round.playFailed ? "Try again" : "Hear it again"}
              onClick={round.replay}
              disabled={!stage.heard || answer !== undefined}
            >
              <SoundIcon />
              {/* Short, so "Again · Slower · Stop" fits one row on a phone, as "Next word · Stop" does after a miss. */}
              {round.playFailed ? "Try again" : "Again"}
            </Button>
            <Button
              kind="quiet"
              aria-keyshortcuts="s"
              onClick={round.replaySlowly}
              disabled={!stage.heard || answer !== undefined}
            >
              Slower
            </Button>
          </>
        )}
        <Button kind="quiet" aria-keyshortcuts="Escape" onClick={round.stop}>
          Stop
        </Button>
      </div>
    </div>
  );
}

type MixedUpProps = {
  word: string;
  heardAs: string;
  voice: EarVoice;
  onPlay: (word: string, voice: EarVoice) => void;
};

/** One mixed-up word on one row: the word, then what it was heard as, both playable in the voice it came in. */
function MixedUp({ word, heardAs, voice, onPlay }: MixedUpProps) {
  return (
    <li className="flex flex-wrap items-center justify-center gap-2">
      <Button kind="soft" size="sm" className="font-display" onClick={() => onPlay(word, voice)}>
        <SoundIcon />
        {word}
      </Button>
      <span className="text-sm text-world-muted">you heard as</span>
      <Button kind="soft" size="sm" onClick={() => onPlay(heardAs, voice)}>
        <SoundIcon />
        {heardAs}
      </Button>
    </li>
  );
}

/** The result fits the panel the stage leaves on a phone (about 24rem), so it compares two mixed-up words at most. */
const MIXED_UP_SHOWN = 2;

function RoundResult({ round, result }: { round: EarRound; result: EarResult }) {
  const { right, of, mixedUp } = result;
  // No card: the result keeps the height of a go, so Bloop above it does not move.
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <h2 className="font-display text-3xl leading-tight font-semibold" aria-live="polite">
        Your ear: {right} of {of}
      </h2>
      {mixedUp.length === 0 ? (
        <p className="text-world-muted">Every word, in all four voices.</p>
      ) : (
        <ul className="flex flex-col gap-2 md:flex-row md:gap-6" aria-label="Words to hear again">
          {mixedUp.slice(0, MIXED_UP_SHOWN).map((mix) => (
            <MixedUp key={mix.word} {...mix} onPlay={round.playWord} />
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button onClick={round.start}>Play again</Button>
        <Button kind="quiet" onClick={round.stop}>
          Try another pair
        </Button>
      </div>
    </div>
  );
}
