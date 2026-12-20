"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { AccountState } from "@/features/practice/schema";
import { authEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { startGoogle } from "@/server/services/account";
import { sessionClient } from "@/server/services/visitor";

export async function continueWithGoogle(_previous: AccountState): Promise<AccountState> {
  let destination: string;
  try {
    const origin = new URL(authEnv().APP_URL).origin;
    const result = await startGoogle(`${origin}/auth/callback`);
    if (!result.ok)
      return {
        status: "error",
        message: "Google sign-in isn’t available right now. Your practice is still here. Please try again.",
      };
    if (result.url)
      (await cookies()).set("google_auth_intent", result.mode, {
        httpOnly: true,
        secure: origin.startsWith("https:"),
        sameSite: "lax",
        path: "/",
        maxAge: 600,
      });
    destination = result.url ?? "/practice";
  } catch {
    logger.error("google_signin_failed", { requestId: crypto.randomUUID() });
    return {
      status: "error",
      message: "Google sign-in isn’t available right now. Your practice is still here. Please try again.",
    };
  }
  redirect(destination);
}

export async function signOutAccount(_previous: AccountState): Promise<AccountState> {
  try {
    const { error } = await (await sessionClient()).auth.signOut({ scope: "local" });
    if (error) return { status: "error", message: "Couldn’t sign out. Please try again." };
  } catch {
    return { status: "error", message: "Couldn’t sign out. Please try again." };
  }
  redirect("/practice");
}
