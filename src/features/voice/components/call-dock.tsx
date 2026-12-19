"use client";

import type { ReactNode } from "react";
import { CaptionsIcon, HangUpIcon, MicIcon, MicOffIcon, TranscriptIcon } from "./icons";

type Props = {
  muted: boolean;
  captions: boolean;
  transcriptOpen: boolean;
  onMute: (muted: boolean) => void;
  onCaptions: (on: boolean) => void;
  onTranscript: (open: boolean) => void;
  onEnd: () => void;
};

/** A quiet round toggle. The shortcut letter shows on desktop, where there is a keyboard. */
function Toggle(props: {
  label: string;
  on: boolean;
  shortcut: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      aria-pressed={props.on}
      aria-keyshortcuts={props.shortcut}
      onClick={props.onClick}
      className={`flex size-12 flex-col items-center justify-center rounded-full transition-transform duration-fast ease-standard active:scale-95 lg:size-14 ${
        props.on ? "bg-world-ink text-world-tint" : "bg-world-soft text-world-ink"
      }`}
    >
      {props.children}
      <span aria-hidden className="hidden text-xs font-semibold lg:block">
        {props.shortcut}
      </span>
    </button>
  );
}

/**
 * The call controls, in the thumb zone on a phone and a pill at the bottom centre on desktop (DESIGN.md §4).
 * Ending is the big, unmistakable one; everything else is a quiet toggle.
 */
export function CallDock(props: Props) {
  return (
    <div className="flex items-center justify-center gap-2 rounded-full bg-world-card p-2 shadow-raised lg:gap-4 lg:p-3">
      <Toggle
        label="Captions"
        on={props.captions}
        shortcut="C"
        onClick={() => props.onCaptions(!props.captions)}
      >
        <CaptionsIcon />
      </Toggle>
      <Toggle
        label="Mute microphone"
        on={props.muted}
        shortcut="M"
        onClick={() => props.onMute(!props.muted)}
      >
        {props.muted ? <MicOffIcon /> : <MicIcon />}
      </Toggle>
      <button
        type="button"
        onClick={props.onEnd}
        aria-keyshortcuts="Escape"
        className="flex h-14 items-center gap-2 rounded-full bg-danger px-5 font-semibold whitespace-nowrap text-white transition-transform duration-fast ease-standard active:scale-95 lg:h-16 lg:px-6"
      >
        <HangUpIcon />
        End call
      </button>
      <Toggle
        label="Transcript"
        on={props.transcriptOpen}
        shortcut="T"
        onClick={() => props.onTranscript(!props.transcriptOpen)}
      >
        <TranscriptIcon />
      </Toggle>
    </div>
  );
}
