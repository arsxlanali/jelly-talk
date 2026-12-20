/**
 * Whose turn it is in a call, read from the two voices' loudness. Gemini Live sends no turn events the page can show
 * in time, but the loudness is there every frame: the character's playback and the user's mic.
 */
export type Turn = "talking" | "listening" | "thinking" | "yours";

/** The character's voice dips between words; it is still talking if it was loud this recently. */
export const TALK_HOLD_MS = 400;
/** After the user stops, the character is thinking for at most this long before it is the user's turn again. */
export const THINK_MS = 4000;

type Moments = {
  now: number;
  /** When the character's voice was last loud, or undefined if it has not spoken yet. */
  voiceAt: number | undefined;
  /** When the user was last heard, or undefined. */
  heardAt: number | undefined;
  hearing: boolean;
};

export function turnOf({ now, voiceAt, heardAt, hearing }: Moments): Turn {
  if (voiceAt !== undefined && now - voiceAt < TALK_HOLD_MS) return "talking";
  if (hearing) return "listening";
  // The character opens the call, so before its first word it is getting ready to speak.
  if (voiceAt === undefined) return "thinking";
  if (heardAt !== undefined && heardAt > voiceAt && now - heardAt < THINK_MS) return "thinking";
  return "yours";
}
