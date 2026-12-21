"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { SameHeight } from "@/components/ui/same-height";
import type { SharedFeedback } from "@/features/feedback/schema";

type Fix = SharedFeedback["fixes"][number];

/** One slot per fix and side: the learner's own words with the better way hidden, or shown. */
const slot = (index: number, shown: boolean) => `${index}-${shown ? "better" : "said"}`;

function Hidden({ said }: { said: string }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-world-muted">You said</p>
      <p className="text-xl">{said}</p>
      <p className="text-world-muted">Say it the better way, out loud.</p>
    </div>
  );
}

function Shown({ better, why }: Fix) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-world-muted">The better way</p>
      <p className="text-xl font-semibold">{better}</p>
      <p className="text-world-muted">{why}</p>
    </div>
  );
}

/**
 * A self-guided retrieval attempt, deliberately without speech capture or an unsupported mastery score. It asks for
 * each fix from memory and only shows the answer on request, so it never just repeats the list above it.
 */
export function PhrasePractice({ fixes }: { fixes: readonly Fix[] }) {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const last = index === fixes.length - 1;
  const next = () => {
    setIndex(last ? 0 : index + 1);
    setShown(false);
  };
  return (
    <section
      aria-labelledby="phrase-title"
      className="jelly-surface flex flex-col gap-4 p-5 jelly-card jelly-panel"
    >
      <header className="flex items-baseline justify-between gap-4">
        <h2 id="phrase-title" className="font-display text-2xl font-semibold">
          Now from memory
        </h2>
        {fixes.length > 1 && (
          <p className="shrink-0 text-sm text-world-muted tabular-nums">
            {index + 1} of {fixes.length}
          </p>
        )}
      </header>
      {/* The slot is as tall as the longest fix, so the button stays put from one to the next. */}
      <SameHeight
        shown={slot(index, shown)}
        versions={Object.fromEntries(
          fixes.flatMap((fix, i) => [
            [slot(i, false), <Hidden key="said" said={fix.said} />],
            [slot(i, true), <Shown key="better" {...fix} />],
          ]),
        )}
      />
      <button
        type="button"
        className={`w-fit ${buttonClass({ kind: "pale" })}`}
        onClick={shown ? next : () => setShown(true)}
      >
        {!shown ? "Show the better way" : last ? "Start again" : "Next one"}
      </button>
      <p className="text-sm text-world-muted">Your microphone is off, and nothing here is scored.</p>
    </section>
  );
}
