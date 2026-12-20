"use client";

import type { TranscriptLine } from "../call-log";
import type { CallFailure } from "../hooks/use-live-call";

/** Plain words for failures: no jokes when something is broken (DESIGN.md voice rules). */
const failureCopy: Record<CallFailure, string> = {
  mic_denied: "Your microphone is blocked. Allow it for this site in your browser settings, then try again.",
  mic_unavailable: "No microphone found. Connect one, or try another browser.",
  mic_insecure: "Voice needs a secure connection. Open this page from its https:// address and try again.",
  voice_disabled: "Voice calls aren't switched on for this site yet.",
  unavailable: "Couldn't reach the voice service. Try again in a minute.",
  lost: "The call dropped. Check your connection and start again.",
  expired: "The voice service closed the call (time limit or a long silence). Start again when you're ready.",
};

type StartProps = { name: string; failure?: CallFailure; connecting: boolean; onStart: () => void };

/**
 * Before the call: the character asks for the mic in its own voice, so the browser prompt that follows has a
 * reason (Google Meet saw +14% grants with a pre-prompt; docs/research/character-call-ux.md).
 */
export function MicPrimer({ name, failure, connecting, onStart }: StartProps) {
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-6 text-center">
      <p className="rounded-md border-2 border-world-soft bg-world-card px-5 py-4 text-lg">
        {failure ? (
          <span role="alert">{failureCopy[failure]}</span>
        ) : (
          <>
            I need ears. Yours, specifically.{" "}
            <span className="text-world-muted">Three minutes, out loud, about your day.</span>
          </>
        )}
      </p>
      <button
        type="button"
        onClick={onStart}
        disabled={connecting}
        className="jelly-surface min-h-14 jelly px-8 font-display text-xl font-semibold disabled:opacity-60"
      >
        {connecting ? `Calling ${name}…` : failure ? "Try again" : `Talk to ${name}`}
      </button>
      <p className="text-sm text-world-muted">
        Your browser will ask for the microphone. {name} only listens during the call.
      </p>
    </div>
  );
}

/** After the call, until the result screen exists: the handoff it will fill. */
export function CallEnded({
  name,
  failure,
  onAgain,
}: {
  name: string;
  failure?: CallFailure;
  onAgain: () => void;
}) {
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-6 text-center">
      <p className="rounded-md border-2 border-world-soft bg-world-card px-5 py-4 text-lg">
        {failure ? (
          <span role="alert">{failureCopy[failure]}</span>
        ) : (
          <>
            {name} is writing your 3 fixes…{" "}
            <span className="text-world-muted">Your result screen is coming in the next build.</span>
          </>
        )}
      </p>
      <button
        type="button"
        onClick={onAgain}
        className="jelly-surface min-h-14 jelly px-8 font-display text-xl font-semibold"
      >
        Talk again
      </button>
    </div>
  );
}

/**
 * Every line of the call so far: a sheet from the bottom on a phone, a side panel on desktop. Closed by default:
 * the point of the call is speaking, not reading (docs/research/character-call-ux.md).
 */
export function TranscriptPanel({
  lines,
  name,
  open,
}: {
  lines: TranscriptLine[];
  name: string;
  open: boolean;
}) {
  return (
    <aside
      aria-label="Transcript"
      hidden={!open}
      className="fixed inset-x-0 bottom-0 z-10 flex max-h-1/2 flex-col gap-3 overflow-y-auto rounded-t-md bg-world-card p-6 shadow-overlay lg:inset-y-0 lg:right-0 lg:left-auto lg:max-h-none lg:w-96 lg:rounded-none"
    >
      <h2 className="font-display text-xl font-semibold">Transcript</h2>
      {lines.length === 0 ? (
        <p className="text-world-muted">Nothing yet. Say hi to {name}.</p>
      ) : (
        <ol role="log" aria-live="polite" className="flex flex-col gap-3">
          {lines.map((line, index) => (
            <li key={index} className={line.speaker === "user" ? "text-world-muted" : ""}>
              <p className="text-sm font-semibold">{line.speaker === "user" ? "You" : name}</p>
              <p>{line.text}</p>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
