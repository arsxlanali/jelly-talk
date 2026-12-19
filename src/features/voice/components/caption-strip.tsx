"use client";

import { useEffect, useState } from "react";
import { captionWindow, type Caption } from "../captions";
import type { LiveCall } from "../hooks/use-live-call";

/** Above this mic level the user is speaking (after the browser's noise suppression). */
const HEARING_LEVEL = 0.02;
const QUIET_VOICE = 0.01;

/** Polls the call every animation frame and re-renders only when the visible caption or "hearing" state changes. */
function useLiveCaption(call: LiveCall): { caption: Caption | undefined; hearing: boolean } {
  const [state, setState] = useState<{ caption: Caption | undefined; hearing: boolean }>({
    caption: undefined,
    hearing: false,
  });
  const { caption, micLevel, voiceLevel } = call;

  useEffect(() => {
    let frame = 0;
    let key = "";
    const tick = () => {
      const next = caption();
      const shown = next && captionWindow(next);
      // Only while the character is quiet: its own voice can leak into the mic.
      const hearing = micLevel() > HEARING_LEVEL && voiceLevel() < QUIET_VOICE;
      const nextKey = `${shown?.words.join(" ") ?? ""}|${shown?.current ?? -1}|${hearing}`;
      if (nextKey !== key) {
        key = nextKey;
        setState({ caption: shown, hearing });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [caption, micLevel, voiceLevel]);

  return state;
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
 * The live caption under the character: its words as they are spoken, the current one in a pill (DESIGN.md §3),
 * and the user's last line in a quieter voice. Hidden from screen readers; the transcript panel is the record.
 */
export function CaptionStrip({ call, name, userLine }: { call: LiveCall; name: string; userLine?: string }) {
  const { caption, hearing } = useLiveCaption(call);

  return (
    <div aria-hidden className="flex w-full max-w-2xl flex-col gap-3 text-center">
      <div className="min-h-16 lg:min-h-20">{caption && <CaptionLine caption={caption} />}</div>
      <p className="min-h-6 text-world-muted">
        {hearing ? `${name} is listening…` : userLine && <span className="italic">You: {userLine}</span>}
      </p>
    </div>
  );
}
