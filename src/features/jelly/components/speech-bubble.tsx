/**
 * What the character says back to a touch, popping out above its head. Spoken words are also announced to
 * screen readers through the polite live region, since the clip itself is not.
 */
type Props = {
  bubble: { line: { text: string }; id: number } | undefined;
  /** Room for a sentence (a friend's pitch) in two lines rather than four. */
  wide?: boolean;
  /**
   * Hang under the character instead of over its head, as a call's captions do: where a stage has its name and
   * progress above the character (Bloop's round), a bubble on top would cover them.
   */
  below?: boolean;
};

export function SpeechBubble({ bubble, wide = false, below = false }: Props) {
  return (
    <div
      aria-live="polite"
      className={`pointer-events-none absolute inset-x-0 flex justify-center ${below ? "top-full mt-3" : "-top-4"}`}
    >
      {bubble && (
        <p
          key={bubble.id}
          className={`relative ${wide ? "max-w-72 md:max-w-sm" : "max-w-64"} pop-in rounded-md border-2 border-world-rim bg-world-card px-4 py-2 text-center font-display text-lg font-semibold text-world-ink shadow-raised`}
        >
          {bubble.line.text}
          <span
            aria-hidden
            className={`absolute left-1/2 size-3 -translate-x-1/2 rotate-45 border-world-rim bg-world-card ${below ? "-top-2 border-t-2 border-l-2" : "-bottom-2 border-r-2 border-b-2"}`}
          />
        </p>
      )}
    </div>
  );
}
