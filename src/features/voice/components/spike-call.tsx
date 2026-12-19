"use client";

import { useState, type FormEvent } from "react";
import type { CharacterId } from "@/features/characters/cast";
import type { TranscriptLine } from "../call-log";
import { useLiveCall, type CallFailure, type CallStatus } from "../hooks/use-live-call";

const failureCopy: Record<CallFailure, string> = {
  mic_denied: "Your microphone is blocked. Allow it for this site in your browser settings, then try again.",
  mic_unavailable: "No microphone found. Connect one, or try another browser.",
  invalid_code: "That access code isn't right. Check it and try again.",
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
        <li key={index} className="rounded-md bg-surface p-4 shadow-raised">
          <p className="text-sm font-semibold text-ink-muted">{line.speaker === "user" ? "You" : name}</p>
          <p>{line.text}</p>
        </li>
      ))}
    </ol>
  );
}

// The focus ring comes from the global :focus-visible rule in globals.css.
const buttonClass =
  "min-h-11 rounded-md px-5 font-semibold transition-opacity duration-base ease-standard disabled:opacity-60";

/**
 * Bare harness for the voice spike: proves mic → Gemini Live → speaker on real devices. The designed talk screen
 * (jelly, chips, timer ring) replaces it in the talk-screen slice.
 */
export function SpikeCall({ character, name }: { character: CharacterId; name: string }) {
  const { status, failure, lines, secondsLeft, start, end } = useLiveCall(character);
  const [code, setCode] = useState("");
  const inCall = status === "starting" || status === "live";

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void start(code);
  };

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex flex-1 flex-col gap-1 text-sm font-semibold">
          Access code
          <input
            type="password"
            autoComplete="off"
            required
            value={code}
            onChange={(event) => setCode(event.target.value)}
            disabled={inCall}
            className="min-h-11 rounded-md border border-line bg-surface px-3 text-base font-normal"
          />
        </label>
        {inCall ? (
          <button type="button" onClick={end} className={`${buttonClass} bg-ink text-white`}>
            End call
          </button>
        ) : (
          <button type="submit" className={`${buttonClass} bg-pip text-ink`}>
            Talk to {name}
          </button>
        )}
      </form>
      <p role="status" aria-live="polite" className="text-ink-muted">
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
