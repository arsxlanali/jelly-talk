import "server-only";
import { serviceClient } from "./client";

type DbFailure = { ok: false; reason: "database_unavailable"; cause: string };
const failure = (cause: string): DbFailure => ({ ok: false, reason: "database_unavailable", cause });

/** Postgres unique_violation: the event id is already stored. */
const ALREADY_TAKEN = "23505";

/**
 * Claims a Stripe event before it is applied. `fresh: false` means an earlier delivery already took it, so a retry
 * changes nothing.
 */
export async function takeStripeEvent(
  id: string,
  type: string,
): Promise<{ ok: true; fresh: boolean } | DbFailure> {
  const { error } = await serviceClient().from("stripe_events").insert({ id, type });
  if (!error) return { ok: true, fresh: true };
  return error.code === ALREADY_TAKEN ? { ok: true, fresh: false } : failure(error.message);
}

/** Lets go of an event that failed to apply, so Stripe's next retry applies it. */
export async function releaseStripeEvent(id: string): Promise<{ ok: true } | DbFailure> {
  const { error } = await serviceClient().from("stripe_events").delete().eq("id", id);
  return error ? failure(error.message) : { ok: true };
}
