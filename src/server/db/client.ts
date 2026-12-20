import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/env";
import type { Database } from "./types";

let service: SupabaseClient<Database> | undefined;

/**
 * The service-role client: bypasses RLS, so only the data layer uses it, for writes a visitor must not make
 * themselves (usage, spend). No session: it acts as the server, never as a user.
 */
export function serviceClient(): SupabaseClient<Database> {
  const env = supabaseEnv();
  service ??= createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return service;
}
