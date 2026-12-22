/**
 * What the character says back to a touch, popping out above its head. Spoken words are also announced to
 * screen readers through the polite live region, since the clip itself is not.
 */
type Props = {
  bubble: { line: { text: string }; id: number | string } | undefined;
  /** Room for a sentence (a friend's pitch) in two lines rather than four. */
  wide?: boolean;
  place?: BubblePlace;
};

/**
 * Over the head; `lifted`, a little higher on a phone, where a small character stands close under the nav and the bubble
 * would hide its face; or `below`, hanging under the character as a call's captions do, where a stage has its name and
 * progress above it (Bloop's round).
 */
export type BubblePlace = "above" | "lifted" | "below";
const places: Record<BubblePlace, string> = {
  above: "-top-4",
  lifted: "-top-8 md:-top-4",
  below: "top-full mt-3",
};

export function SpeechBubble({ bubble, wide = false, place = "above" }: Props) {
  return (
    <div
      aria-live="polite"
      className={`pointer-events-none absolute inset-x-0 flex justify-center ${places[place]}`}
    >
      {bubble && (
        <p
          key={bubble.id}
          className={`relative w-max shrink-0 ${wide ? "max-w-72 md:max-w-sm" : "max-w-64"} pop-in rounded-md border-2 border-world-rim bg-world-card px-4 py-2 text-center font-display text-lg font-semibold text-world-ink shadow-raised`}
        >
          {bubble.line.text}
          <span
            aria-hidden
            className={`absolute left-1/2 size-3 -translate-x-1/2 rotate-45 border-world-rim bg-world-card ${place === "below" ? "-top-2 border-t-2 border-l-2" : "-bottom-2 border-r-2 border-b-2"}`}
          />
        </p>
      )}
    </div>
  );
}
