import "server-only";
import type { User } from "@supabase/supabase-js";
import type { GoogleIntent } from "@/features/auth/schema";
import { readSubscription } from "@/server/db/subscriptions";
import { isPlus } from "./entitlements";
import { sessionClient } from "./visitor";

type AuthClient = Awaited<ReturnType<typeof sessionClient>>;
type Start = { ok: true; url: string | null; mode: GoogleIntent } | { ok: false };

const googleCredentials = (callbackUrl: string) => ({
  provider: "google" as const,
  options: {
    redirectTo: callbackUrl,
    skipBrowserRedirect: true,
    queryParams: { prompt: "select_account" },
  },
});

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
  const credentials = googleCredentials(callbackUrl);
  const result =
    mode === "link"
      ? await client.auth.linkIdentity(credentials)
      : await client.auth.signInWithOAuth(credentials);
  return !result.error && result.data.url ? { ok: true, url: result.data.url, mode } : { ok: false };
}

type Switch = Start | { ok: false; reason: "has_plus" };

/**
 * Signs a guest in to an account they already have, leaving the guest behind: the visitor was told their calls here
 * don't move over. A guest with Plus stays, because the subscription belongs to the guest and nobody could reach it
 * again. So a plan that can't be read refuses too, unlike planOf, where "free" is the safe guess.
 */
export async function switchToExisting(
  callbackUrl: string,
  deps = { client: sessionClient, subscription: readSubscription },
): Promise<Switch> {
  const client = await deps.client();
  const { data, error } = await client.auth.getUser();
  if (error && error.name !== "AuthSessionMissingError") return { ok: false };
  if (data.user && isSavedAccount(data.user)) return { ok: true, url: null, mode: "login" };
  if (data.user) {
    const read = await deps.subscription(data.user.id);
    if (!read.ok) return { ok: false };
    if (isPlus(read.subscription)) return { ok: false, reason: "has_plus" };
  }
  const result = await client.auth.signInWithOAuth(googleCredentials(callbackUrl));
  return !result.error && result.data.url
    ? { ok: true, url: result.data.url, mode: data.user ? "switch" : "login" }
    : { ok: false };
}

function permanentUser(user: User | null): user is User {
  return user !== null && isSavedAccount(user);
}

/** Whoever is here now must be who the visit to Google started with: only a guest who asked is ever left behind. */
function mayFinish(mode: GoogleIntent, previous: User | null): boolean {
  if (mode === "login") return previous === null;
  return previous !== null && (mode === "link" || !isSavedAccount(previous));
}

/** Caller buffers cookie writes until this ownership check succeeds. No arbitrary UUID or email-based merging. */
export async function finishGoogle(client: AuthClient, code: string, mode: GoogleIntent, flowId?: string) {
  const before = await client.auth.getUser();
  if (before.error && before.error.name !== "AuthSessionMissingError") return false;
  const previous = before.data.user;
  if (!mayFinish(mode, previous)) return false;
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
