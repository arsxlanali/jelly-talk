import type { ReactNode } from "react";

type Props = {
  /** What the character says, on a jelly card; none when the screen should stay clear around the character. */
  card?: ReactNode;
  /** The one thing to do: a button, or a link that looks like one. */
  action: ReactNode;
  /** One line of small print under the action. */
  note?: ReactNode;
};

/**
 * The layout under a character on the talk screen, the same for every friend: a card in its voice, the action, and a
 * line of small print. Starting a call, ending one and unlocking a friend all use it, so they line up.
 */
export function Offer({ card, action, note }: Props) {
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-6 text-center">
      {card && (
        <div className="jelly-surface w-full px-5 py-4 text-lg text-pretty jelly-card jelly-panel">
          {card}
        </div>
      )}
      {action}
      {note && <p className="text-sm text-pretty text-world-muted">{note}</p>}
    </div>
  );
}
