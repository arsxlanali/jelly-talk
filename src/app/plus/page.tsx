import { Suspense } from "react";
import { castIdSchema, type CastId } from "@/features/characters/cast";
import { PlusStage } from "./plus-stage";

type Notice = "cancelled" | "error" | undefined;

async function Plus({ searchParams }: Pick<PageProps<"/plus">, "searchParams">) {
  const query = await searchParams;
  const notice: Notice = query.cancelled ? "cancelled" : query.error ? "error" : undefined;
  // The friend whose "Unlock" button brought them here; Pip is free, so anything else means Sterling.
  const asked = castIdSchema.safeParse(query.friend);
  const friend: CastId = asked.success && asked.data !== "pip" ? asked.data : "sterling";
  return <PlusStage notice={notice} friend={friend} />;
}

/** The paywall: what Plus brings, the two plans, and the way to Stripe Checkout. */
export default function PlusPage({ searchParams }: PageProps<"/plus">) {
  return (
    <Suspense fallback={<PlusStage notice={undefined} friend="sterling" />}>
      <Plus searchParams={searchParams} />
    </Suspense>
  );
}
