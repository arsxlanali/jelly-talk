import "server-only";
import { z } from "zod";
import type { Account } from "@/features/auth/schema";
import { avatarUrlSchema } from "@/lib/avatar";
import { isSavedAccount } from "./account";
import { sessionClient } from "./visitor";

const displayMetadata = z.object({ name: z.string().optional(), full_name: z.string().optional() });
// Google sends its photo under both keys; either may be missing.
const photoMetadata = z.object({ avatar_url: z.unknown(), picture: z.unknown() }).partial();
const identitiesSchema = z.array(z.object({ provider: z.string(), identity_data: z.unknown() }));

/**
 * Where the Google profile can be. Supabase copies it into user_metadata only when Google created the user; a guest
 * who linked Google keeps their anonymous metadata, and the profile lives on the linked identity instead.
 */
function profileSources(user: { user_metadata: unknown; identities?: unknown }): unknown[] {
  const identities = identitiesSchema.safeParse(user.identities ?? []);
  const google = identities.success
    ? identities.data.find((identity) => identity.provider === "google")?.identity_data
    : undefined;
  return [google, user.user_metadata];
}

/** A display label only: metadata is not trusted for authorization and no email/token reaches the header. */
function accountName(sources: unknown[]): string {
  for (const source of sources) {
    const parsed = displayMetadata.safeParse(source);
    const name = parsed.success
      ? (parsed.data.full_name ?? parsed.data.name ?? "").trim().split(/\s+/)[0]
      : "";
    if (name) return name.slice(0, 80);
  }
  return "Your account";
}

/** The user's own Google photo, for their own header only; anything that isn't a Google photo URL is dropped. */
function accountAvatar(sources: unknown[]): string | undefined {
  for (const source of sources) {
    const parsed = photoMetadata.safeParse(source);
    const photo = avatarUrlSchema.safeParse(
      parsed.success ? (parsed.data.avatar_url ?? parsed.data.picture) : null,
    );
    if (photo.success) return photo.data;
  }
  return undefined;
}

/** Reading the header must never create a guest or query reports/subscriptions. */
export async function readAccountStatus(
  deps = { client: sessionClient },
): Promise<{ ok: true; account: Account } | { ok: false }> {
  const { data, error } = await (await deps.client()).auth.getUser();
  if (error && error.name !== "AuthSessionMissingError") return { ok: false };
  if (!data.user || !isSavedAccount(data.user)) return { ok: true, account: { status: "guest" } };
  const sources = profileSources(data.user);
  const avatarUrl = accountAvatar(sources);
  const account: Account = {
    status: "signed_in",
    name: accountName(sources),
    ...(avatarUrl && { avatarUrl }),
  };
  return { ok: true, account };
}
