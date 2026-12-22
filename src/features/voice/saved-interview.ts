import type { InterviewRequest } from "@/features/characters/interview";

/** The last interview set up in this browser, so practising for the same job again is one tap. */
const SAVED_KEY = "jelly-talk:interview";
/** Same-tab writes don't fire "storage", so a change announces itself to the cards that show it. */
const SAVED_EVENT = "jelly-talk:interview-saved";

/** Calls `onChange` whenever the saved interview is written or forgotten in this tab. */
export function subscribeSavedInterview(onChange: () => void) {
  window.addEventListener(SAVED_EVENT, onChange);
  return () => window.removeEventListener(SAVED_EVENT, onChange);
}

export function readSavedInterview(): string | null {
  return localStorage.getItem(SAVED_KEY);
}

export function saveInterview(interview: InterviewRequest) {
  localStorage.setItem(SAVED_KEY, JSON.stringify(interview));
  window.dispatchEvent(new Event(SAVED_EVENT));
}

/**
 * Removes it on sign-out. It holds the role and the pasted job ad, and it belongs to no account: without this, the
 * next person to use this browser would see the job and could start an interview with it in one tap.
 */
export function forgetSavedInterview() {
  localStorage.removeItem(SAVED_KEY);
  window.dispatchEvent(new Event(SAVED_EVENT));
}
