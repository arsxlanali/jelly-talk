import "server-only";
import { z } from "zod";
import type { Account } from "@/features/auth/schema";
import { isSavedAccount } from "./account";
import { sessionClient } from "./visitor";

const displayMetadata = z.object({ name: z.string().optional(), full_name: z.string().optional() });

/** A display label only: metadata is not trusted for authorization and no email/token reaches the header. */
function accountName(metadata: unknown): string {
  const parsed = displayMetadata.safeParse(metadata);
  if (!parsed.success) return "Your account";
  const name = (parsed.data.full_name ?? parsed.data.name ?? "").trim().split(/\s+/)[0];
  return name ? name.slice(0, 80) : "Your account";
}

/** Reading the header must never create a guest or query reports/subscriptions. */
export async function readAccountStatus(
  deps = { client: sessionClient },
): Promise<{ ok: true; account: Account } | { ok: false }> {
  const { data, error } = await (await deps.client()).auth.getUser();
  if (error && error.name !== "AuthSessionMissingError") return { ok: false };
  if (!data.user || !isSavedAccount(data.user)) return { ok: true, account: { status: "guest" } };
  return { ok: true, account: { status: "signed_in", name: accountName(data.user.user_metadata) } };
}
