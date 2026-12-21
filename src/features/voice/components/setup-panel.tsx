"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { BackIcon, ChevronIcon, CloseIcon } from "@/components/ui/icons";

/**
 * The setup before a call that needs answers first, on the stage beside the caller (DESIGN.md §4, "Stage setup"):
 * Sterling's interview and Miso's scenes. One question per step.
 */

const TITLE_ID = "setup-step-title";

/**
 * Where a setup is, and which way it got there: going back slides the other way.
 */
export function useSteps<Step>(first: Step) {
  const [{ step, back }, setView] = useState({ step: first, back: false });
  return {
    step,
    back,
    go: (next: Step) => setView({ step: next, back: false }),
    goBack: (to: Step) => setView({ step: to, back: true }),
  };
}

type PanelProps = {
  /** Names the step: a new one slides in, from the right going forward and from the left going back. */
  stepKey: string;
  back: boolean;
  onClose: () => void;
  children: ReactNode;
};

/** The jelly panel the steps slide through. Escape goes back to the select, as the close button does. */
export function SetupPanel({ stepKey, back, onClose, children }: PanelProps) {
  return (
    <section
      aria-labelledby={TITLE_ID}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className="jelly-surface flex w-full max-w-md slide-in-left flex-col gap-5 px-5 pt-5 pb-6 jelly-card jelly-panel"
    >
      <div key={stepKey} className={`flex flex-col gap-5 ${back ? "step-back" : "step-forward"}`}>
        {children}
      </div>
    </section>
  );
}

type HeaderProps = {
  step: number;
  of: number;
  title: string;
  detail?: string;
  onBack?: () => void;
  onClose: () => void;
};

export function StepHeader({ step, of, title, detail, onBack, onClose }: HeaderProps) {
  return (
    <header className="flex items-start gap-2">
      {onBack && (
        <Button kind="quiet" size="icon" aria-label="Back" onClick={onBack}>
          <BackIcon />
        </Button>
      )}
      <div className="flex-1">
        <p className="text-sm font-semibold text-world-muted">
          Step {step} of {of}
        </p>
        <h2 id={TITLE_ID} className="font-display text-2xl font-semibold text-balance">
          {title}
        </h2>
        {detail && <p className="text-world-muted">{detail}</p>}
      </div>
      <Button kind="quiet" size="icon" aria-label="Close" onClick={onClose}>
        <CloseIcon />
      </Button>
    </header>
  );
}

/** Long enough to see the row fill and its chevron step forward, short enough not to feel like waiting. */
const CHOSEN_MS = 220;

/**
 * A list where tapping a row marks it chosen, then acts a beat later, so the answer visibly lands before the next
 * step replaces it. Only the first tap counts.
 */
export function useChoice() {
  const [chosen, setChosen] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const choose = (key: string, then: () => void) => {
    if (chosen !== undefined) return;
    setChosen(key);
    timer.current = setTimeout(then, CHOSEN_MS);
  };
  return { chosen, choose };
}

const rowClass =
  "group choice flex min-h-14 w-full items-center justify-between gap-3 rounded-sm border-2 border-world-soft bg-world-tint px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-focus";

type RowProps = { chosen: boolean; onClick: () => void; title: string; hint?: string };

export function ChoiceRow({ chosen, onClick, title, hint }: RowProps) {
  return (
    <li>
      <button type="button" onClick={onClick} data-chosen={chosen || undefined} className={rowClass}>
        <span className="flex flex-col">
          <span className="text-lg font-semibold">{title}</span>
          {hint && <span className="text-sm text-world-muted group-data-chosen:text-world-card">{hint}</span>}
        </span>
        <ChevronIcon />
      </button>
    </li>
  );
}
