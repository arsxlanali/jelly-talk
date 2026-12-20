"use client";

import { useEffect, useState } from "react";
import { captionWindow, type Caption } from "../captions";
import type { LiveCall } from "../hooks/use-live-call";
import { turnOf, type Turn } from "../turn";

/** Above this mic level the user is speaking (after the browser's noise suppression). */
const HEARING_LEVEL = 0.02;
const QUIET_VOICE = 0.01;
/** Under this many seconds the time pill fills with the character's colour. */
const LAST_SECONDS = 30;

type Moment = { caption: Caption | undefined; turn: Turn };

/** Polls the call every animation frame and re-renders only when the visible caption or the turn changes. */
function useCallMoment(call: LiveCall): Moment {
  const [moment, setMoment] = useState<Moment>({ caption: undefined, turn: "thinking" });
  const { caption, micLevel, voiceLevel } = call;

  useEffect(() => {
    let frame = 0;
    let key = "";
    let voiceAt: number | undefined;
    let heardAt: number | undefined;
    const tick = (now: number) => {
      const shown = caption();
      const words = shown && captionWindow(shown);
      const voice = voiceLevel();
      if (voice >= QUIET_VOICE) voiceAt = now;
      // Only while the character is quiet: its own voice can leak into the mic.
      const hearing = micLevel() > HEARING_LEVEL && voice < QUIET_VOICE;
      if (hearing) heardAt = now;
      const turn = turnOf({ now, voiceAt, heardAt, hearing });
      const nextKey = `${words?.words.join(" ") ?? ""}|${words?.current ?? -1}|${turn}`;
      if (nextKey !== key) {
        key = nextKey;
        setMoment({ caption: words, turn });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [caption, micLevel, voiceLevel]);

  return moment;
}

/** Words the character stresses arrive in capitals ("you WENT?"): keep them, and give them weight. */
const isStressed = (word: string) => /^[^a-z]*[A-Z]{2,}[^a-z]*$/.test(word);

function CaptionLine({ caption }: { caption: Caption }) {
  return (
    <p className="text-xl leading-snug font-semibold text-pretty lg:text-2xl">
      {caption.words.map((word, index) => (
        <span key={index}>
          <span
            className={[
              "-mx-1 rounded-sm px-1 transition-opacity duration-fast ease-standard",
              index === caption.current ? "bg-world-soft" : "",
              index > caption.current ? "opacity-50" : "",
              isStressed(word) ? "font-bold" : "",
            ].join(" ")}
          >
            {word}
          </span>{" "}
        </span>
      ))}
    </p>
  );
}

/**
 * What the character is saying, in a jelly speech bubble hanging from it, the word being spoken in a pill
 * (DESIGN.md §3). While the user speaks or waits for the answer, what the app heard sits under it in a quieter
 * bubble of their own, so a learner sees they were understood. Hidden from screen readers: the transcript is the record.
 */
export function CallBubble({ call, userLine }: { call: LiveCall; userLine?: string }) {
  const { caption, turn } = useCallMoment(call);
  const heard = userLine && (turn === "listening" || turn === "thinking") ? userLine : undefined;
  if (!caption && !heard) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute top-full left-1/2 flex w-screen max-w-md -translate-x-1/2 flex-col gap-2 px-4 pt-3"
    >
      {caption && (
        <div className="relative">
          <span className="absolute -top-2 left-1/2 size-5 -translate-x-1/2 rotate-45 border-t-2 border-l-2 border-world-rim bg-white" />
          <div className="jelly-surface px-5 py-3 text-center jelly-card jelly-panel">
            <CaptionLine caption={caption} />
          </div>
        </div>
      )}
      {heard && (
        <p className="max-w-4/5 pop-in self-end rounded-md bg-world-soft px-4 py-2 text-world-muted">
          <span className="font-semibold">You: </span>
          {heard}
        </p>
      )}
    </div>
  );
}

const turnCopy: Record<Turn, (name: string) => string> = {
  talking: (name) => `${name} is talking`,
  listening: (name) => `${name} is listening`,
  thinking: (name) => `${name} is thinking`,
  yours: () => "Your turn",
};

/**
 * Whose turn it is and the time left, as two small pills. The turn is announced to screen readers; the time is
 * read when focused, not every second.
 */
export function CallTurn({ call, name }: { call: LiveCall; name: string }) {
  const { turn } = useCallMoment(call);
  const left = call.clock?.left;
  const last = left !== undefined && left <= LAST_SECONDS;

  return (
    <div className="flex items-center gap-2">
      <p
        role="status"
        className="flex min-h-10 items-center gap-2 rounded-full bg-world-card px-4 font-semibold shadow-raised"
      >
        <span
          aria-hidden
          className={`size-2.5 rounded-full bg-world-rim ${turn === "yours" ? "animate-pulse motion-reduce:animate-none" : ""}`}
        />
        {turnCopy[turn](name)}
      </p>
      {left !== undefined && (
        <p
          className={`flex min-h-10 items-center rounded-full px-4 font-semibold tabular-nums shadow-raised transition-colors duration-slow ${last ? "bg-world-ink text-world-card" : "bg-world-card"}`}
        >
          <span className="sr-only">Time left: </span>
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </p>
      )}
    </div>
  );
}
