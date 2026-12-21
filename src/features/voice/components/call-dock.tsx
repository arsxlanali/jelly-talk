"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { Turn } from "../turn";
import { CaptionsIcon, HangUpIcon, MicIcon, MicOffIcon } from "@/components/ui/icons";

type Props = {
  name: string;
  turn: Turn;
  muted: boolean;
  captions: boolean;
  transcriptOpen: boolean;
  onMute: (muted: boolean) => void;
  onCaptions: (on: boolean) => void;
  onTranscript: (open: boolean) => void;
  onEnd: () => void;
};

const turnCopy: Record<Turn, (name: string) => string> = {
  talking: (name) => `${name} is talking`,
  listening: (name) => `${name} is listening`,
  thinking: (name) => `${name} is thinking`,
  yours: () => "Your turn",
};

/** A round button with its label under it, as on a phone call; labels line up whatever the button's size. */
function CallButton({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex w-20 flex-col items-center gap-2">
      <div className="flex h-20 items-center">{children}</div>
      <span aria-hidden className="text-sm font-semibold">
        {label}
      </span>
    </div>
  );
}

/**
 * The call's controls, laid out like a phone call (DESIGN.md §4): captions, a big red hang-up in the middle, and the
 * mic, which also shows whose turn it is (a ring pulses round it on the user's turn). The transcript opens from a
 * link under them. Screen readers hear the turn from a live region; the keys C, M, T and Escape still work.
 */
export function CallDock(props: Props) {
  const yours = props.turn === "yours" && !props.muted;
  return (
    <div className="flex flex-col items-center gap-3">
      <p role="status" className="sr-only">
        {turnCopy[props.turn](props.name)}
      </p>
      <div className="flex items-start justify-center gap-6">
        <CallButton label="Captions">
          <Button
            kind="soft"
            size="icon-lg"
            aria-label="Captions"
            aria-pressed={props.captions}
            aria-keyshortcuts="C"
            onClick={() => props.onCaptions(!props.captions)}
          >
            <CaptionsIcon />
          </Button>
        </CallButton>
        <CallButton label="End">
          <Button
            kind="danger"
            size="icon-xl"
            aria-label="End call"
            aria-keyshortcuts="Escape"
            onClick={props.onEnd}
          >
            <HangUpIcon />
          </Button>
        </CallButton>
        <CallButton label={props.muted ? "Muted" : yours ? "Your turn" : "Mute"}>
          <span className={`rounded-full ${yours ? "turn-ring" : ""}`}>
            <Button
              kind="soft"
              size="icon-lg"
              aria-label="Mute microphone"
              aria-pressed={props.muted}
              aria-keyshortcuts="M"
              onClick={() => props.onMute(!props.muted)}
            >
              {props.muted ? <MicOffIcon /> : <MicIcon />}
            </Button>
          </span>
        </CallButton>
      </div>
      <Button
        kind="quiet"
        size="sm"
        aria-label="Transcript"
        aria-pressed={props.transcriptOpen}
        aria-keyshortcuts="T"
        onClick={() => props.onTranscript(!props.transcriptOpen)}
      >
        {props.transcriptOpen ? "Hide transcript" : "Show transcript"}
      </Button>
    </div>
  );
}
