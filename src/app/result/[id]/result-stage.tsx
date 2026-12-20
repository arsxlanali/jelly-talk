"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { TRIAL_DAYS } from "@/features/billing/plans";
import { cast, castIdSchema } from "@/features/characters/cast";
import type { Mood } from "@/features/jelly/brain/expressions";
import { JellyStage, LockGlyph } from "@/features/jelly/components/jelly-stage";
import type { Beat } from "@/features/jelly/stage/director";
import { ResultMessage, ResultReady, ResultSkeleton } from "@/features/feedback/components/result-panels";
import { useCallResult, type ResultState } from "@/features/feedback/hooks/use-call-result";

/** Pip beside the result: opposite the text on wide screens, above it on a phone. Its mood follows the result. */
const resultBeat = (mood: Mood): Beat => ({
  id: `result-${mood}`,
  cast: ["pip"],
  world: "pip",
  word: "",
  wide: { x: 0.5, y: 0.02, size: 0.44 },
  narrow: { x: 0, y: 0.56, size: 0.22 },
  mood,
});

function moodOf(state: ResultState): Mood {
  if (state.kind === "loading") return "thinking";
  if (state.kind !== "result") return "sad";
  const moods: Record<string, Mood> = {
    ready: "happy",
    writing: "thinking",
    too_short: "encouraging",
    failed: "sad",
  };
  return moods[state.result.status] ?? "neutral";
}

const talkAgain = (
  <Link href="/talk/pip" className={buttonClass({ size: "lg" })}>
    Talk to Pip again
  </Link>
);

/** The paywall's first door: the full report is part of Plus. Points at the prices until checkout lands. */
const unlock = (
  <div className="flex flex-col items-start gap-2">
    <Link href="/#start" className={buttonClass({ size: "lg" })}>
      <LockGlyph className="size-5" />
      Unlock the full report
    </Link>
    <p className="text-sm text-world-muted">Free for {TRIAL_DAYS} days with Plus. Cancel anytime.</p>
  </div>
);

function ResultBody({
  state,
  onReload,
  onWriteAgain,
}: {
  state: ResultState;
  onReload: () => void;
  onWriteAgain: () => void;
}) {
  if (state.kind === "loading") return <ResultSkeleton status="Opening your fixes…" />;
  if (state.kind === "not_found")
    return (
      <ResultMessage title="This call isn’t here" action={talkAgain}>
        <p>A result opens only in the browser that made the call. Talk to Pip to get your own.</p>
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
  return <Outcome result={state.result} onWriteAgain={onWriteAgain} />;
}

function Outcome({
  result,
  onWriteAgain,
}: {
  result: Extract<ResultState, { kind: "result" }>["result"];
  onWriteAgain: () => void;
}) {
  const character = castIdSchema.safeParse(result.characterId);
  const name = character.success ? cast[character.data].name : "Pip";
  switch (result.status) {
    case "ready":
      return <ResultReady name={name} feedback={result.feedback} unlock={unlock} />;
    case "writing":
      return <ResultSkeleton status={`${name} is writing your 3 fixes…`} />;
    case "too_short":
      return (
        <ResultMessage title={`${name} needs a bit more to go on`} action={talkAgain}>
          <p>You only said a few words, so there’s nothing honest to fix yet.</p>
          <p className="text-world-muted">
            Next time, tell {name} about your day: what you did, who you saw, what went wrong.
          </p>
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

/** The result screen: the fixes on one side, Pip on the other, in Pip's world. */
export function ResultStage({ id }: { id: string }) {
  const { state, reload, writeAgain } = useCallResult(id);
  return (
    <div data-world="pip" className="relative flex min-h-dvh flex-col bg-world-wall text-world-ink">
      <JellyStage beat={resultBeat(moodOf(state))} />
      <nav aria-label="Page" className="relative z-30 flex justify-center px-4 pt-4">
        <Link href="/" className="jelly-surface px-5 py-2 font-display text-xl font-semibold jelly-card">
          Jelly Talk
        </Link>
      </nav>
      <main className="pointer-events-none relative z-10 flex-1 px-6 pt-64 pb-16 md:px-16 md:pt-16">
        <div className="pointer-events-auto max-w-xl">
          <ResultBody state={state} onReload={reload} onWriteAgain={() => void writeAgain()} />
        </div>
      </main>
    </div>
  );
}
