"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { AccountState } from "@/features/auth/schema";
import { authEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { startGoogle, switchToExisting } from "@/server/services/account";

const unavailable: AccountState = {
  status: "error",
  message: "Google sign-in isn’t available right now. Your practice is still here. Please try again.",
};
const hasPlus: AccountState = {
  status: "error",
  message: "Your Plus belongs to the practice in this browser, so we’ve kept you here.",
};

/** Sends the visitor to Google by one of the two ways in, remembering which until they are back. */
async function goToGoogle(start: typeof startGoogle | typeof switchToExisting): Promise<AccountState> {
  let destination: string;
  try {
    const origin = new URL(authEnv().APP_URL).origin;
    const result = await start(`${origin}/auth/callback`);
    if (!result.ok) return "reason" in result ? hasPlus : unavailable;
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
    return unavailable;
  }
  redirect(destination);
}

export async function continueWithGoogle(_previous: AccountState): Promise<AccountState> {
  return goToGoogle(startGoogle);
}

/** "Open my account": the guest has been told that their calls in this browser stay behind. */
export async function openExistingAccount(_previous: AccountState): Promise<AccountState> {
  return goToGoogle(switchToExisting);
}
