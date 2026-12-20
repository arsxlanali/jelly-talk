import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseEnv } from "@/lib/env";

export type Visitor = { ok: true; userId: string } | { ok: false; cause: string };

/**
 * Who is calling: the Supabase user in the session cookie, or a new anonymous user if there is none, so a visitor
 * talks to Pip without signing up and still has a real identity for caps and RLS. Only for route handlers and server
 * functions, where cookies can be written: a new or refreshed session goes back to the browser in this response.
 */
export async function currentVisitor(): Promise<Visitor> {
  const env = supabaseEnv();
  const cookieStore = await cookies();
  const supabase = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        for (const { name, value, options } of toSet) cookieStore.set(name, value, options);
      },
    },
  });

  // getUser asks the auth server, so a forged or revoked cookie is not trusted.
  const { data } = await supabase.auth.getUser();
  if (data.user) return { ok: true, userId: data.user.id };

  const signedIn = await supabase.auth.signInAnonymously();
  if (signedIn.error || !signedIn.data.user)
    return { ok: false, cause: signedIn.error?.message ?? "no user" };
  return { ok: true, userId: signedIn.data.user.id };
}
