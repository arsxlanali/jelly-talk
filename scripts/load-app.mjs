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

/** Imports src/<path>, e.g. appModule("server/services/flash-model.ts"). */
export const appModule = (path) => import(pathToFileURL(join(root, "src", path)).href);
