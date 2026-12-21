"use client";

import Link from "next/link";
import { Button, buttonClass } from "@/components/ui/button";
import { Offer } from "@/components/ui/offer";
import { PLUS_SECONDS_PER_DAY, PLUS_SECONDS_PER_MONTH, poolReturnsOn } from "@/features/billing/plans";
import type { TranscriptLine } from "../call-log";
import type { RememberedFix } from "../hooks/use-call-memory";
import type { CallFailure } from "../hooks/use-live-call";

/** Plain words for failures: no jokes when something is broken (DESIGN.md voice rules). */
export const failureCopy: Record<CallFailure, string> = {
  mic_denied: "Your microphone is blocked. Allow it for this site in your browser settings, then try again.",
  mic_unavailable: "No microphone found. Connect one, or try another browser.",
  mic_insecure: "Voice needs a secure connection. Open this page from its https:// address and try again.",
  voice_disabled: "Voice calls aren't switched on for this site yet.",
  month_cap_reached: "That's this month's Plus minutes used.",
  cap_reached: "That's today's free call used.",
  ip_limited: "Today's free calls on this network are used up.",
  not_entitled: "This friend comes with Plus. Start the free trial to call them.",
  spend_ceiling: "Pip has had so many calls today it needs a rest. Calls open again tomorrow.",
  unavailable: "Couldn't reach the voice service. Try again in a minute.",
  lost: "The call dropped. Check your connection and start again.",
  expired: "The voice service closed the call (time limit or a long silence). Start again when you're ready.",
};

type StartProps = {
  name: string;
  invite: { line: string; aside: string };
  /** The phrase from the last call that the character will bring back, if any. */
  remembered?: RememberedFix;
  failure?: CallFailure;
  connecting: boolean;
  onStart: () => void;
};

/**
 * Before the call: the character asks for the mic in its own voice, so the browser prompt that follows has a
 * reason (Google Meet saw +14% grants with a pre-prompt; docs/research/character-call-ux.md).
 */
export function MicPrimer({ name, invite, remembered, failure, connecting, onStart }: StartProps) {
  return (
    <Offer
      card={
        failure ? (
          <p role="alert">{failureCopy[failure]}</p>
        ) : (
          <>
            <p>
              {invite.line} <span className="text-world-muted">{invite.aside}</span>
            </p>
            {remembered && <Remembered name={name} fix={remembered} />}
          </>
        )
      }
      action={
        <Button size="lg" onClick={onStart} disabled={connecting}>
          {connecting ? `Calling ${name}…` : failure ? "Try again" : `Talk to ${name}`}
        </Button>
      }
      note={`Your browser will ask for the microphone. ${name} only listens during the call.`}
    />
  );
}

/**
 * What the character will bring back from the last call, shown so the learner knows the memory is there (and why
 * the chat may wander towards it). The better phrasing only: the learner's own slip isn't repeated back at them.
 */
function Remembered({ name, fix }: { name: string; fix: NonNullable<RememberedFix> }) {
  return (
    <p className="mt-3 border-t-2 border-world-soft pt-3 text-base">
      <span className="block text-sm text-world-muted">{name} remembers from last time</span>
      <span className="font-semibold">“{fix.better}”</span>
    </p>
  );
}

type CapFailure = "month_cap_reached" | "cap_reached" | "ip_limited";

/** Refusals that no retry would fix today: the learner's minutes, or their network's free calls, are used. */
export const isCapFailure = (failure: CallFailure | undefined): failure is CapFailure =>
  failure === "month_cap_reached" || failure === "cap_reached" || failure === "ip_limited";

/** Plus has a daily ceiling inside a monthly pool; say which one ran out, and when it comes back. */
function PlusCapOffer({ name, month }: { name: string; month: boolean }) {
  return (
    <Offer
      card={
        month ? (
          <p role="alert">
            That’s this month’s {PLUS_SECONDS_PER_MONTH / 60} minutes used.{" "}
            <span className="text-world-muted">They come back on {poolReturnsOn(new Date())}.</span>
          </p>
        ) : (
          <p role="alert">
            That’s today’s {PLUS_SECONDS_PER_DAY / 60} minutes used.{" "}
            <span className="text-world-muted">{name} will be here tomorrow.</span>
          </p>
        )
      }
      action={
        <Link href="/talk" className={buttonClass({ size: "lg" })}>
          Back to the cast
        </Link>
      }
      note={`Plus is ${PLUS_SECONDS_PER_MONTH / 60} minutes a month, up to ${PLUS_SECONDS_PER_DAY / 60} a day.`}
    />
  );
}

/** The minutes are used: no retry button that would only fail again, but the way to more time (or when it returns). */
type CapProps = { name: string; failure: CapFailure; plus: boolean };

export function DailyCapOffer({ name, failure, plus }: CapProps) {
  if (plus) return <PlusCapOffer name={name} month={failure === "month_cap_reached"} />;
  return (
    <Offer
      card={
        <p role="alert">
          {failureCopy[failure]}{" "}
          <span className="text-world-muted">
            {name} will be here tomorrow, or keep talking now with Plus.
          </span>
        </p>
      }
      action={
        <Link href="/plus?from=cap" className={buttonClass({ size: "lg" })}>
          See Plus
        </Link>
      }
      note="Your free call comes back every day."
    />
  );
}

/**
 * After the call, on the way to the result screen: the character writes the fixes while the transcript goes to the
 * server. If it can't be sent (offline), the transcript is still here and the learner can send it again. A call that
 * never got going (`failure`, nothing to send) offers another try instead.
 */
export function CallEnded({
  name,
  failure,
  sending,
  onRetrySend,
  onAgain,
}: {
  name: string;
  failure?: CallFailure;
  /** writing: the transcript is on its way; failed: it couldn't be sent; undefined: nothing to send. */
  sending?: "writing" | "failed";
  onRetrySend: () => void;
  onAgain: () => void;
}) {
  if (sending === "failed")
    return (
      <Offer
        card={
          <p role="alert">Couldn’t send your call to {name}. Check your connection, then send it again.</p>
        }
        action={
          <Button size="lg" onClick={onRetrySend}>
            Send again
          </Button>
        }
      />
    );
  if (sending === "writing")
    return (
      <Offer
        card={
          <p role="status">
            {name} is writing your 3 fixes…{" "}
            <span className="text-world-muted">Only takes a few seconds.</span>
          </p>
        }
        action={
          <Button size="lg" disabled>
            Writing your fixes…
          </Button>
        }
      />
    );
  return (
    <Offer
      card={
        failure ? (
          <p role="alert">{failureCopy[failure]}</p>
        ) : (
          <p>That call was too short to write anything up.</p>
        )
      }
      action={
        <Button size="lg" onClick={onAgain}>
          Talk again
        </Button>
      }
    />
  );
}

/**
 * Every line of the call so far, on a jelly card: a sheet above the controls on a phone, a side panel on desktop.
 * Closed by default: the point of the call is speaking, not reading (docs/research/character-call-ux.md).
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
      className="fixed inset-x-0 bottom-52 z-20 px-4 lg:inset-y-4 lg:right-4 lg:left-auto lg:w-96 lg:px-0"
    >
      <div className="jelly-surface flex max-h-96 flex-col gap-3 overflow-y-auto p-6 jelly-card jelly-panel lg:h-full lg:max-h-none">
        <h2 className="font-display text-xl font-semibold">Transcript</h2>
        {lines.length === 0 ? (
          <p className="text-world-muted">Nothing yet. Say hi to {name}.</p>
        ) : (
          <ol role="log" aria-live="polite" className="flex flex-col gap-3">
            {lines.map((line, index) => (
              <li
                key={index}
                className={line.speaker === "user" ? "self-end rounded-md bg-world-soft px-3 py-2" : ""}
              >
                <p className="text-sm font-semibold text-world-muted">
                  {line.speaker === "user" ? "You" : name}
                </p>
                <p>{line.text}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </aside>
  );
}
