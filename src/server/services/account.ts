import "server-only";
import type { User } from "@supabase/supabase-js";
import { sessionClient } from "./visitor";

type AuthClient = Awaited<ReturnType<typeof sessionClient>>;
type Start = { ok: true; url: string | null; mode: "link" | "login" } | { ok: false };

/** Existing permanent identities are already saved, including Google accounts without a usable email field. */
export function isSavedAccount(user: Pick<User, "is_anonymous">): boolean {
  return user.is_anonymous === false;
}

/** Link guests rather than signing them into a new UUID and orphaning their calls. */
export async function startGoogle(callbackUrl: string, deps = { client: sessionClient }): Promise<Start> {
  const client = await deps.client();
  const { data, error } = await client.auth.getUser();
  if (error && error.name !== "AuthSessionMissingError") return { ok: false };
  if (data.user && isSavedAccount(data.user)) return { ok: true, url: null, mode: "login" };
  const mode = data.user ? "link" : "login";
  const credentials = {
    provider: "google" as const,
    options: {
      redirectTo: callbackUrl,
      skipBrowserRedirect: true,
      queryParams: { prompt: "select_account" },
    },
  };
  const result =
    mode === "link"
      ? await client.auth.linkIdentity(credentials)
      : await client.auth.signInWithOAuth(credentials);
  return !result.error && result.data.url ? { ok: true, url: result.data.url, mode } : { ok: false };
}

function permanentUser(user: User | null): user is User {
  return user !== null && isSavedAccount(user);
}

/** Caller buffers cookie writes until this ownership check succeeds. No arbitrary UUID or email-based merging. */
export async function finishGoogle(
  client: AuthClient,
  code: string,
  mode: "link" | "login",
  flowId?: string,
) {
  const before = await client.auth.getUser();
  if (before.error && before.error.name !== "AuthSessionMissingError") return false;
  const previous = before.data.user;
  if (mode === "link" && !previous) return false;
  if (mode === "login" && previous) return false;
  const result = await client.auth.exchangeCodeForSession(code, { flowId });
  if (result.error) return false;
  const verified = await client.auth.getUser();
  const user = verified.data.user;
  if (verified.error || !permanentUser(user)) return false;
  return mode !== "link" || user.id === previous?.id;
}

/** Ends this browser session only; reports remain owned by the permanent account. */
export async function signOutCurrentAccount(deps = { client: sessionClient }): Promise<boolean> {
  const { error } = await (await deps.client()).auth.signOut({ scope: "local" });
  return !error;
}
