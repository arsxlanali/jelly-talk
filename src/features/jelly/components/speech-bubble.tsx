/**
 * What the character says back to a touch, popping out above its head. Spoken words are also announced to
 * screen readers through the polite live region, since the clip itself is not.
 */
export function SpeechBubble({ bubble }: { bubble: { line: { text: string }; id: number } | undefined }) {
  return (
    <div aria-live="polite" className="pointer-events-none absolute inset-x-0 -top-4 flex justify-center">
      {bubble && (
        <p
          key={bubble.id}
          className="relative max-w-64 pop-in rounded-md border-2 border-world-rim bg-world-card px-4 py-2 text-center font-display text-lg font-semibold text-world-ink shadow-raised"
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
