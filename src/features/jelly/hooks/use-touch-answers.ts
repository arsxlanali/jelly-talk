"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CharacterId } from "@/features/characters/cast";
import { clipsRecorded, reactionLines, touchNotes, type ReactionLine } from "@/features/characters/reactions";
import { logger } from "@/lib/logger";
import type { TouchReaction } from "../brain/jelly-brain";

/** In a call, at most one touch note per this many seconds, so poking cannot drown out the conversation. */
const NOTE_EVERY_SECONDS = 8;
/**
 * Outside a call, a poke gets a new line no sooner than this. Everything else (a hit, a stretch, a pinch) always
 * gets its answer, even right after the poke that started it.
 */
const LINE_EVERY_SECONDS = 1.4;
/** Long enough for the longest clip, so the words stay up while they are being said. */
const BUBBLE_SECONDS = 3.5;

type Options = {
  character: CharacterId;
  inCall: boolean;
  /** Tells the live model what just happened, so it answers in its own voice. */
  sendNote: (text: string) => void;
};

/** Picks a line for the reaction, never the one said last time when there is a choice. */
function pickLine(lines: readonly ReactionLine[], last: ReactionLine | undefined): ReactionLine | undefined {
  const fresh = lines.filter((line) => line !== last);
  const from = fresh.length > 0 ? fresh : lines;
  return from[Math.floor(Math.random() * from.length)];
}

/**
 * How a character answers being touched: outside a call, a speech bubble and a short clip in its own voice; in a
 * call, a note to the live model, which reacts out loud. Sound only ever starts from a touch (a user gesture).
 */
export function useTouchAnswers({ character, inCall, sendNote }: Options) {
  const [bubble, setBubble] = useState<{ line: ReactionLine; id: number }>();
  const [soundOn, setSoundOn] = useState(true);
  const lastAt = useRef(-Infinity);
  const audio = useRef<HTMLAudioElement>(undefined);

  useEffect(() => {
    if (!bubble) return;
    const timer = setTimeout(() => setBubble(undefined), BUBBLE_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [bubble]);

  const speak = useCallback(
    (line: ReactionLine) => {
      audio.current?.pause();
      if (!soundOn || !clipsRecorded[character]) return;
      const clip = new Audio(line.clip);
      audio.current = clip;
      clip.play().catch((error: unknown) => logger.debug("reaction_clip_unplayed", { error }));
    },
    [soundOn, character],
  );

  const onReaction = useCallback(
    (reaction: TouchReaction) => {
      const now = performance.now() / 1000;
      if (inCall) {
        if (now - lastAt.current < NOTE_EVERY_SECONDS) return;
        lastAt.current = now;
        sendNote(touchNotes[reaction]);
        return;
      }
      const minor = reaction === "poke" || reaction === "pester";
      if (minor && now - lastAt.current < LINE_EVERY_SECONDS) return;
      const line = pickLine(reactionLines[character][reaction], bubble?.line);
      if (!line) return;
      lastAt.current = now;
      setBubble({ line, id: now });
      speak(line);
    },
    [inCall, sendNote, character, bubble, speak],
  );

  const toggleSound = useCallback(() => {
    audio.current?.pause();
    setSoundOn((on) => !on);
  }, []);

  // In a call the character answers out loud, so a bubble left over from before it would only be in the way.
  return { bubble: inCall ? undefined : bubble, onReaction, soundOn, toggleSound };
}
