"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { LockIcon } from "@/components/ui/icons";
import { HomePill } from "@/components/ui/home-pill";
import { PhrasePractice } from "@/features/practice/components/phrase-practice";
import { TRIAL_DAYS } from "@/features/billing/plans";
import { cast, castIdSchema, takesCalls, type CastId, type CharacterId } from "@/features/characters/cast";
import type { Mood } from "@/features/jelly/brain/expressions";
import { JellyStage } from "@/features/jelly/components/jelly-stage";
import type { Beat } from "@/features/jelly/stage/director";
import { ResultMessage, ResultReady, ResultSkeleton } from "@/features/feedback/components/result-panels";
import { useCallResult, type ResultState } from "@/features/feedback/hooks/use-call-result";

/** The caller beside the result: opposite the text on wide screens, above it on a phone. Its mood follows the result. */
const resultBeat = (mood: Mood, caller: CastId): Beat => ({
  id: `result-${caller}-${mood}`,
  cast: [caller],
  world: caller,
  word: "",
  wide: { x: 0.5, y: 0.02, size: 0.44 },
  narrow: { x: 0, y: 0.56, size: 0.22 },
  mood,
});

function moodOf(state: ResultState): Mood {
  if (state.kind === "loading") return "thinking";
  if (state.kind !== "result") return "sad";
  // A scene that didn't work out: no grin over "Not this time."
  if (state.result.status === "ready" && state.result.feedback.scene?.outcome === "not_yet")
    return "encouraging";
  const moods: Record<string, Mood> = {
    ready: "happy",
    writing: "thinking",
    too_short: "encouraging",
    failed: "sad",
  };
  return moods[state.result.status] ?? "neutral";
}

const TalkAgain = ({ caller }: { caller: CastId }) => (
  <Link href={`/talk/${caller}`} className={buttonClass({ size: "lg" })}>
    {caller === "miso" ? "Play another scene" : `Talk to ${cast[caller].name} again`}
  </Link>
);

/** The paywall's first door: the full report is part of Plus. Only a free visitor sees it, after a call with Pip. */
const unlock = (
  <div className="flex flex-col items-start gap-2 pt-2">
    <Link
      href="/plus?from=result"
      data-world="pip"
      className={`w-full sm:w-fit ${buttonClass({ size: "lg" })}`}
    >
      <LockIcon />
      Unlock the full report
    </Link>
    <p className="text-sm text-world-muted">Free for {TRIAL_DAYS} days with Plus. Cancel anytime.</p>
  </div>
);

type BodyProps = { state: ResultState; caller: CastId; onReload: () => void; onWriteAgain: () => void };

function ResultBody({ state, caller, onReload, onWriteAgain }: BodyProps) {
  if (state.kind === "loading") return <ResultSkeleton status="Opening your fixes…" />;
  if (state.kind === "not_found")
    return (
      <ResultMessage title="This call isn’t here" action={<TalkAgain caller={caller} />}>
        <p>Sign in to the account that made this call, or open it in the original browser.</p>
        <Link href={`/practice?with=${caller}`} className={buttonClass({ kind: "soft" })}>
          Open saved practice
        </Link>
      </ResultMessage>
    );
  if (state.kind === "error")
    return (
      <ResultMessage
        title="Couldn’t load your fixes"
        action={
          <button type="button" className={buttonClass({ size: "lg" })} onClick={onReload}>
            Try again
          </button>
        }
      >
        <p>Check your connection, then try again. Your call is saved.</p>
      </ResultMessage>
    );
  return <Outcome result={state.result} caller={caller} onWriteAgain={onWriteAgain} />;
}

/** What to do differently so the next call has something to go on, in each caller's own terms. */
const nextTimeAdvice: Record<CharacterId, string> = {
  pip: "Next time, tell Pip about your day: what you did, who you saw, what went wrong.",
  sterling: "Next time, answer Sterling’s questions in full: where you were, what you did, how it ended.",
  miso: "Next time, say what you came for. If something goes wrong, ask what they can do about it.",
};

type OutcomeProps = {
  result: Extract<ResultState, { kind: "result" }>["result"];
  caller: CastId;
  onWriteAgain: () => void;
};

function Outcome({ result, caller, onWriteAgain }: OutcomeProps) {
  const { name } = cast[caller];
  const talkAgain = <TalkAgain caller={caller} />;
  switch (result.status) {
    case "ready":
      return (
        <>
          <ResultReady
            name={name}
            feedback={result.feedback}
            scene={
              result.scene && result.feedback.scene
                ? { id: result.scene, result: result.feedback.scene }
                : undefined
            }
            unlock={unlock}
            practice={
              <div className="flex flex-col items-start gap-4 *:first:self-stretch">
                <PhrasePractice fixes={result.feedback.fixes} />
                <Link href={`/practice?with=${caller}`} className={buttonClass({ kind: "pale" })}>
                  Save and revisit your practice
                </Link>
              </div>
            }
          />
          {/* With the full report there is nothing to unlock: the next step is another call. */}
          {result.feedback.report && <div className="mt-8">{talkAgain}</div>}
        </>
      );
    case "writing":
      return <ResultSkeleton status={`${name} is writing your fixes…`} />;
    case "too_short":
      return (
        <ResultMessage title={`${name} needs a bit more to go on`} action={talkAgain}>
          <p>You only said a few words, so there’s nothing honest to fix yet.</p>
          <p className="text-world-muted">{nextTimeAdvice[takesCalls(caller) ? caller : "pip"]}</p>
        </ResultMessage>
      );
    case "failed":
      return (
        <ResultMessage
          title={`${name} couldn’t write your fixes`}
          action={
            result.canRetry ? (
              <button type="button" className={buttonClass({ size: "lg" })} onClick={onWriteAgain}>
                Write them again
              </button>
            ) : (
              talkAgain
            )
          }
        >
          <p>
            {result.canRetry
              ? "Your call is saved. Ask again and it only takes a few seconds."
              : "Your call is saved, but the fixes couldn’t be written this time."}
          </p>
        </ResultMessage>
      );
  }
}

/** Whose call it was: the stored call once it has loaded, the address's hint before that. */
function callerOf(state: ResultState, hint: CastId): CastId {
  if (state.kind !== "result") return hint;
  const stored = castIdSchema.safeParse(state.result.characterId);
  return stored.success ? stored.data : hint;
}

/** The result screen: the fixes on one side, the caller on the other, in the caller's world. */
export function ResultStage({ id, hint }: { id: string; hint: CastId }) {
  const { state, reload, writeAgain } = useCallResult(id);
  const caller = callerOf(state, hint);
  return (
    <div
      data-world={caller}
      className="relative flex min-h-dvh flex-col bg-world-wall text-world-ink transition-colors duration-slow"
    >
      <JellyStage beat={resultBeat(moodOf(state), caller)} scrollsWithPage />
      <HomePill />
      <main className="pointer-events-none relative z-10 flex-1 px-6 pt-64 pb-16 md:px-16 md:pt-16">
        <div className="pointer-events-auto max-w-xl">
          <ResultBody
            state={state}
            caller={caller}
            onReload={reload}
            onWriteAgain={() => void writeAgain()}
          />
        </div>
      </main>
    </div>
  );
}
