"use client";

import type { CharacterId } from "@/features/characters/cast";
import type { TranscriptLine } from "../call-log";
import { useLiveCall, type CallFailure, type CallStatus } from "../hooks/use-live-call";

const failureCopy: Record<CallFailure, string> = {
  mic_denied: "Your microphone is blocked. Allow it for this site in your browser settings, then try again.",
  mic_unavailable: "No microphone found. Connect one, or try another browser.",
  mic_insecure: "Voice needs a secure connection. Open this page from its https:// address and try again.",
  voice_disabled: "Voice calls aren't switched on for this site yet.",
  unavailable: "Couldn't reach the voice service. Try again in a minute.",
  lost: "The call dropped. Check your connection and start again.",
  expired: "The voice service closed the call (time limit or a long silence). Start again when you're ready.",
};

const formatClock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

function statusText(status: CallStatus, name: string, secondsLeft: number | undefined): string {
  if (status === "starting") return `Connecting to ${name}…`;
  if (status === "live")
    return `On a call with ${name}${secondsLeft === undefined ? "" : `, ${formatClock(secondsLeft)} left`}`;
  if (status === "ended") return "Call ended.";
  return "";
}

function Transcript({ lines, name }: { lines: TranscriptLine[]; name: string }) {
  if (lines.length === 0) return null;
  return (
    <ol className="flex flex-col gap-3" aria-label="Transcript">
      {lines.map((line, index) => (
        <li key={index} className="rounded-md bg-world-card p-4">
          <p className="text-sm font-semibold text-world-muted">{line.speaker === "user" ? "You" : name}</p>
          <p>{line.text}</p>
        </li>
      ))}
    </ol>
  );
}

// The focus ring comes from the global :focus-visible rule in globals.css.
const buttonClass =
  "min-h-11 rounded-md px-5 font-semibold transition-opacity duration-base ease-standard disabled:opacity-60 sm:self-start";

/**
 * Bare harness for the voice spike: proves mic → Gemini Live → speaker on real devices. The designed talk screen
 * (jelly, chips, timer ring) replaces it in the talk-screen slice.
 */
export function SpikeCall({ character, name }: { character: CharacterId; name: string }) {
  const { status, failure, lines, secondsLeft, start, end } = useLiveCall(character);
  const inCall = status === "starting" || status === "live";

  return (
    <div className="flex flex-col gap-6">
      {inCall ? (
        <button type="button" onClick={end} className={`${buttonClass} bg-world-ink text-world-tint`}>
          End call
        </button>
      ) : (
        <button type="button" onClick={() => void start()} className={`${buttonClass} jelly`}>
          Talk to {name}
        </button>
      )}
      <p role="status" aria-live="polite" className="text-world-muted">
        {statusText(status, name, secondsLeft)}
      </p>
      {failure && (
        <p role="alert" className="text-danger">
          {failureCopy[failure]}
        </p>
      )}
      <Transcript lines={lines} name={name} />
    </div>
  );
}
