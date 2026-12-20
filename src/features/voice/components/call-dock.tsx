"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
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

/** A round toggle on the dark bar, light when on. The shortcut letter shows on desktop, where there is a keyboard. */
function Toggle(props: {
  label: string;
  on: boolean;
  shortcut: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      kind="ink"
      size="icon-lg"
      aria-label={props.label}
      aria-pressed={props.on}
      aria-keyshortcuts={props.shortcut}
      onClick={props.onClick}
    >
      {props.children}
      <span aria-hidden className="hidden text-xs font-semibold lg:block">
        {props.shortcut}
      </span>
    </Button>
  );
}

/**
 * The call controls in the landing's dark jelly bar, in the thumb zone on a phone and at the bottom centre on desktop
 * (DESIGN.md §4). Ending is the big, unmistakable one; everything else is a round toggle.
 */
export function CallDock(props: Props) {
  return (
    <div className="jelly-surface flex items-center justify-center gap-2 p-2 jelly-ink lg:gap-4 lg:p-3">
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
      <Button kind="danger" size="lg" onClick={props.onEnd} aria-keyshortcuts="Escape">
        <HangUpIcon />
        End call
      </Button>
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
