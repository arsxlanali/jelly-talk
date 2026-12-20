import "server-only";

/**
 * Which Gemini Live model and API version the calls use. On their own, with no app imports, so the reaction-clip
 * script (scripts/generate-reaction-clips.mjs) speaks through exactly the model a call does.
 */

/** GA native-audio Live model (Google docs, Dec 2026). ADR 0001. */
export const LIVE_MODEL = "gemini-live-1";
/** Ephemeral tokens work only on v1beta per the current docs (the SDK's JSDoc still says v1alpha; docs win). */
export const LIVE_API_VERSION = "v1beta";
