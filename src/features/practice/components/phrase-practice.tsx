"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { SameHeight } from "@/components/ui/same-height";
import type { SharedFeedback } from "@/features/feedback/schema";

/** A self-guided retrieval attempt, deliberately without speech capture or an unsupported mastery score. */
export function PhrasePractice({ fix }: { fix: SharedFeedback["fixes"][number] }) {
  const [step, setStep] = useState<"read" | "recall" | "reveal">("read");
  return (
    <section
      aria-labelledby="phrase-title"
      className="jelly-surface flex flex-col gap-4 p-6 jelly-card jelly-panel"
    >
      <h2 id="phrase-title" className="font-display text-2xl font-semibold">
        Make this phrase yours
      </h2>
      {/* Hiding the phrase swaps three lines for one; the slot keeps its height so the buttons stay put. */}
      <SameHeight
        shown={step === "recall" ? "recall" : "phrase"}
        versions={{
          recall: (
            <p className="text-lg">
              Say the improved sentence from memory. Then try using it about something else in your day.
            </p>
          ),
          phrase: (
            <div className="flex flex-col gap-3">
              <p className="text-world-muted">
                {step === "read"
                  ? "Read this once, then hide it and try saying it yourself."
                  : "Compare with the phrase. It’s fine to need another look."}
              </p>
              <p className="text-xl font-semibold">{fix.better}</p>
              <p>{fix.why}</p>
            </div>
          ),
        }}
      />
      <div className="flex flex-wrap gap-3">
        {step === "read" ? (
          <button type="button" className={buttonClass()} onClick={() => setStep("recall")}>
            Hide and practise
          </button>
        ) : step === "recall" ? (
          <button type="button" className={buttonClass()} onClick={() => setStep("reveal")}>
            Show the phrase
          </button>
        ) : (
          <button type="button" className={buttonClass()} onClick={() => setStep("recall")}>
            Try without looking again
          </button>
        )}
      </div>
      <p className="text-sm text-world-muted">
        Practise out loud or silently. Your microphone is off; this exercise isn’t scored.
      </p>
    </section>
  );
}
