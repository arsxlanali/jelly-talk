import { Suspense } from "react";
import { castIdSchema, type CastId } from "@/features/characters/cast";
import type { BrowserEvents } from "@/lib/analytics-events";
import { PlusStage } from "./plus-stage";

type Notice = "cancelled" | "error" | "billing" | undefined;

function noticeOf(query: Awaited<PageProps<"/plus">["searchParams"]>): Notice {
  if (query.cancelled) return "cancelled";
  if (query.error) return "error";
  return query.billing ? "billing" : undefined;
}

type Source = BrowserEvents["paywall_viewed"]["source"];
/** The door each link names in `?from=`; without one it is the account menu's link, or the address itself. */
const doors = new Map<unknown, Source>([
  ["result", "result"],
  ["locked", "locked_character"],
  ["cap", "daily_cap"],
]);

async function Plus({ searchParams }: Pick<PageProps<"/plus">, "searchParams">) {
  const query = await searchParams;
  const notice = noticeOf(query);
  // The friend whose "Unlock" button brought them here; Pip is free, so anything else means Sterling.
  const asked = castIdSchema.safeParse(query.friend);
  const friend: CastId = asked.success && asked.data !== "pip" ? asked.data : "sterling";
  // Back from Stripe, or after an error, it is still the same visit to the paywall: not counted again.
  const source = notice ? undefined : (doors.get(query.from) ?? "direct");
  return <PlusStage notice={notice} friend={friend} source={source} />;
}

/** The paywall: what Plus brings, the two plans, and the way to Stripe Checkout. */
export default function PlusPage({ searchParams }: PageProps<"/plus">) {
  return (
    <Suspense fallback={<PlusStage notice={undefined} friend="sterling" source={undefined} />}>
      <Plus searchParams={searchParams} />
    </Suspense>
  );
}
