/** Time left as a ring around the character instead of a clock in a corner (research: docs/research). */
export function TimeRing({ secondsLeft, totalSeconds }: { secondsLeft: number; totalSeconds: number }) {
  const left = Math.max(0, Math.min(1, secondsLeft / totalSeconds));
  const clock = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`;

  return (
    <>
      <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90">
        <circle cx="50" cy="50" r="48" fill="none" strokeWidth="1.5" className="stroke-world-soft" />
        <circle
          cx="50"
          cy="50"
          r="48"
          fill="none"
          strokeWidth="1.5"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={1 - left}
          className="stroke-world-rim"
        />
      </svg>
      <p className="absolute inset-x-0 -bottom-8 text-center text-sm font-semibold text-world-muted tabular-nums">
        <span className="sr-only">Time left: </span>
        {clock}
      </p>
    </>
  );
}
