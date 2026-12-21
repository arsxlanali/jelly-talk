/**
 * Lets a script import the app's own TypeScript modules, so trials and tests run the code that ships instead of a
 * copy. Node strips the types; this resolves what it can't: the "@/…" alias (tsconfig paths) and extensionless
 * relative imports between .ts files. Run scripts with `--conditions=react-server` so `server-only` modules load.
 */
import { registerHooks } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");

registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier.startsWith("@/"))
      return next(pathToFileURL(join(root, "src", `${specifier.slice(2)}.ts`)).href, context);
    if (specifier.startsWith(".") && context.parentURL?.endsWith(".ts") && !/\.[cm]?[jt]s$/.test(specifier))
      return next(new URL(`${specifier}.ts`, context.parentURL).href, context);
    return next(specifier, context);
  },
});

/**
 * Scripts that call Gemini run on the free-tier key (GEMINI_TRIAL_API_KEY in .env.local), never on the paid one by
 * accident. The app's modules read GEMINI_API_KEY, so it is replaced with the trial key for this process. `--paid`
 * keeps the paid key instead, when the engineer chooses to pay for a run (the free tier was full on 21 Dec 2026).
 * Call it before any app module makes a request.
 */
export function switchToTrialKey() {
  if (process.argv.includes("--paid")) {
    if (!process.env.GEMINI_API_KEY) {
      console.error("--paid needs GEMINI_API_KEY in .env.local, and --env-file=.env.local.");
      process.exit(1);
    }
    console.log("Using the paid key (GEMINI_API_KEY): this run is billed.");
    return process.env.GEMINI_API_KEY;
  }
  const key = process.env.GEMINI_TRIAL_API_KEY;
  if (!key) {
    console.error(
      "Set GEMINI_TRIAL_API_KEY (a free-tier key) in .env.local, or pass --paid to use the paid key.",
    );
    process.exit(1);
  }
  process.env.GEMINI_API_KEY = key;
  return key;
}

/** Imports src/<path>, e.g. appModule("server/services/flash-model.ts"). */
export const appModule = (path) => import(pathToFileURL(join(root, "src", path)).href);
