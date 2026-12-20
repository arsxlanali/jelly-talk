import type { ReactNode } from "react";
import { Button } from "./button";

type Props = {
  name: string;
  /** What they practise and their plan, under the name. */
  detail: ReactNode;
  /** Beside the name, e.g. a padlock for a friend that comes with Plus. */
  badge?: ReactNode;
  /** The name as the page's heading (the talk screen) or as plain text under a chapter's own heading (the landing). */
  as: "h1" | "p";
  onStep: (by: number) => void;
  /** One line under the plate, kept in place even when empty so the plate never moves. */
  hint?: { text: string; shown: boolean };
};

/**
 * The picked friend's name plate between two arrows, like a game's character select: on the talk screen and in the
 * landing's roll call.
 */
export function NamePlate({ name, detail, badge, as: Name, onStep, hint }: Props) {
  return (
    <div className="flex w-full max-w-md items-center justify-between gap-3">
      <Button kind="quiet" size="icon" aria-label="Previous character" onClick={() => onStep(-1)}>
        <Arrow towards="left" />
      </Button>
      <div className="flex flex-col items-center text-center" aria-live="polite">
        <div className="flex items-center gap-2">
          <Name className="font-display text-4xl font-semibold md:text-5xl">{name}</Name>
          {badge}
        </div>
        <p className="md:text-lg">{detail}</p>
        {hint && (
          <p
            aria-hidden={!hint.shown}
            className={`mt-1 text-sm font-semibold text-world-muted transition-opacity duration-slow ${hint.shown ? "" : "opacity-0"}`}
          >
            {hint.text}
          </p>
        )}
      </div>
      <Button kind="quiet" size="icon" aria-label="Next character" onClick={() => onStep(1)}>
        <Arrow towards="right" />
      </Button>
    </div>
  );
}

function Arrow({ towards }: { towards: "left" | "right" }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
    >
      <path
        d={towards === "left" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
