type Line = { from: "character" | "learner"; text: string };

/** A few lines of a call as chat bubbles, to show what one is like: the character on the left, the learner on the right. */
export function SampleChat({ label, lines }: { label: string; lines: readonly Line[] }) {
  return (
    <ol aria-label={label} className="flex flex-col gap-2 text-base">
      {lines.map(({ from, text }) => (
        <li
          key={text}
          className={`w-fit max-w-xs rounded-md px-4 py-2 font-semibold ${from === "learner" ? "self-end bg-world-ink text-world-card" : "bg-world-soft"}`}
        >
          {text}
        </li>
      ))}
    </ol>
  );
}
