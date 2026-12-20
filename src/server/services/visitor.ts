import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseEnv } from "@/lib/env";

export type Visitor = { ok: true; userId: string } | { ok: false; cause: string };

/** A Supabase client on this request's cookies: a refreshed session goes back to the browser in the response. */
export async function sessionClient() {
  const env = supabaseEnv();
  const cookieStore = await cookies();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        for (const { name, value, options } of toSet) cookieStore.set(name, value, options);
      },
    },
  });
}

/**
 * The visitor already in the session cookie, or none. For reading their own things (a call's result): asking must
 * never create a user. getUser asks the auth server, so a forged or revoked cookie is not trusted.
 */
export async function signedInVisitor(): Promise<Visitor> {
  const { data } = await (await sessionClient()).auth.getUser();
  return data.user ? { ok: true, userId: data.user.id } : { ok: false, cause: "no session" };
}

/**
 * Who is calling: the visitor in the session cookie, or a new anonymous user if there is none, so a visitor talks to
 * Pip without signing up and still has a real identity for caps and RLS. Only for route handlers and server
 * functions, where cookies can be written.
 */
export async function currentVisitor(): Promise<Visitor> {
  const supabase = await sessionClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) return { ok: true, userId: data.user.id };

  const signedIn = await supabase.auth.signInAnonymously();
  if (signedIn.error || !signedIn.data.user)
    return { ok: false, cause: signedIn.error?.message ?? "no user" };
  return { ok: true, userId: signedIn.data.user.id };
}
