/**
 * What the character says back to a touch, popping out above its head. Spoken words are also announced to
 * screen readers through the polite live region, since the clip itself is not.
 */
type Props = {
  bubble: { line: { text: string }; id: number | string } | undefined;
  /** Room for a sentence (a friend's pitch) in two lines rather than four. */
  wide?: boolean;
  /** Higher up on a phone, where a small character stands close under the nav and the bubble would hide its face. */
  lifted?: boolean;
};

export function SpeechBubble({ bubble, wide = false, lifted = false }: Props) {
  return (
    <div
      aria-live="polite"
      className={`pointer-events-none absolute inset-x-0 ${lifted ? "-top-8 md:-top-4" : "-top-4"} flex justify-center`}
    >
      {bubble && (
        <p
          key={bubble.id}
          className={`relative w-max shrink-0 ${wide ? "max-w-72 md:max-w-sm" : "max-w-64"} pop-in rounded-md border-2 border-world-rim bg-world-card px-4 py-2 text-center font-display text-lg font-semibold text-world-ink shadow-raised`}
        >
          {bubble.line.text}
          <span
            aria-hidden
            className="absolute -bottom-2 left-1/2 size-3 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-world-rim bg-world-card"
          />
        </p>
      )}
    </div>
  );
}
