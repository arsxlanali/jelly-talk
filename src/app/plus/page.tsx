import { Suspense } from "react";
import { PlusStage } from "./plus-stage";

type Notice = "cancelled" | "error" | undefined;

async function Plus({ searchParams }: Pick<PageProps<"/plus">, "searchParams">) {
  const query = await searchParams;
  const notice: Notice = query.cancelled ? "cancelled" : query.error ? "error" : undefined;
  return <PlusStage notice={notice} />;
}

/** The paywall: what Plus brings, the two plans, and the way to Stripe Checkout. */
export default function PlusPage({ searchParams }: PageProps<"/plus">) {
  return (
    <Suspense fallback={<PlusStage notice={undefined} />}>
      <Plus searchParams={searchParams} />
    </Suspense>
  );
}
