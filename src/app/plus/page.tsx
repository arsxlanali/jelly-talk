import { Suspense } from "react";
import { castIdSchema, type CastId } from "@/features/characters/cast";
import { PlusStage } from "./plus-stage";

type Notice = "cancelled" | "error" | "billing" | undefined;

function noticeOf(query: Awaited<PageProps<"/plus">["searchParams"]>): Notice {
  if (query.cancelled) return "cancelled";
  if (query.error) return "error";
  return query.billing ? "billing" : undefined;
}

async function Plus({ searchParams }: Pick<PageProps<"/plus">, "searchParams">) {
  const query = await searchParams;
  const notice = noticeOf(query);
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
