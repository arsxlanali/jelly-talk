/**
 * Google's free tier turns requests away when it is busy (503 "high demand", 429) or answers past our timeout
 * ("aborted"). For a trial that must not read as a failure of what is being tested, so scripts ask again after 2, 4, 8
 * and 16 seconds. Any other error is thrown at once. (The app itself retries at most once: backend rules.)
 */
const BUSY = /\b(503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|aborted)\b/;
const TRIES = 5;

/** Runs `ask` until it resolves, waiting between tries while Google is busy. Errors name `label`. */
export async function patiently(label, ask) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await ask();
    } catch (error) {
      if (attempt === TRIES || !BUSY.test(error.message)) throw new Error(`${label}: ${error.message}`);
      const why = error.message.match(BUSY)?.[1] ?? "busy";
      console.log(`  ${label} busy (${why}), asking again in ${2 ** attempt} s`);
      await new Promise((resolve) => setTimeout(resolve, 2 ** attempt * 1000));
    }
  }
}

/** For the app's flash-model runs, which return `{ ok: false, cause }` instead of throwing. */
export const okOrThrow = (run) => {
  if (!run.ok) throw new Error(run.cause);
  return run;
};
