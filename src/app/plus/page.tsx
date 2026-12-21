import type { Metadata } from "next";
import { Suspense } from "react";
import { PlanComparison } from "@/features/billing/components/plan-comparison";
import { PlusQuestions } from "@/features/billing/components/plus-questions";
import {
  formatUsd,
  FREE_SECONDS_PER_DAY,
  PLUS_SECONDS_PER_MONTH,
  plusPlans,
  TRIAL_DAYS,
} from "@/features/billing/plans";
import type { Door, PlusFriend } from "@/features/billing/offer";
import { cast, castIdSchema } from "@/features/characters/cast";
import { PlusBenefits } from "./plus-benefits";
import { PlusStage } from "./plus-stage";

export const metadata: Metadata = {
  title: "Pricing · Jelly Talk",
  description: `${cast.pip.name} is free, ${FREE_SECONDS_PER_DAY / 60} minutes a day. Plus adds ${cast.sterling.name}’s job interviews, ${PLUS_SECONDS_PER_MONTH / 60} minutes a month and the full report: ${formatUsd(plusPlans.yearly.priceUsd)} a year or ${formatUsd(plusPlans.monthly.priceUsd)} a month, after ${TRIAL_DAYS} days free.`,
};

type Notice = "cancelled" | "error" | "billing" | undefined;

function noticeOf(query: Awaited<PageProps<"/plus">["searchParams"]>): Notice {
  if (query.cancelled) return "cancelled";
  if (query.error) return "error";
  return query.billing ? "billing" : undefined;
}

/** The door each link names in `?from=`; without one it is the account menu's link, or the address itself. */
const doors = new Map<unknown, Door>([
  ["result", "result"],
  ["locked", "locked_character"],
  ["cap", "daily_cap"],
]);

async function Plus({ searchParams }: Pick<PageProps<"/plus">, "searchParams">) {
  const query = await searchParams;
  const notice = noticeOf(query);
  // The friend whose "Unlock" button brought them here; Pip is free, so anything else means Sterling.
  const asked = castIdSchema.safeParse(query.friend);
  const friend: PlusFriend = asked.success && asked.data !== "pip" ? asked.data : "sterling";
  // Back from Stripe, or after an error, it is still the same visit to the paywall: not counted again.
  const door = notice ? undefined : (doors.get(query.from) ?? "direct");
  return (
    <PlusStage notice={notice} friend={friend} door={door} benefits={<PlusBenefits friend={friend} />}>
      <PlanComparison />
      <PlusQuestions />
    </PlusStage>
  );
}

/**
 * The paywall and the pricing page in one: a promise, the two plans and the way to Stripe Checkout on the first screen,
 * then what changes for the learner (visitors only), who comes with Plus, Free next to Plus and the questions people
 * ask.
 */
export default function PlusPage({ searchParams }: PageProps<"/plus">) {
  return (
    <Suspense fallback={<PlusStage notice={undefined} friend="sterling" door={undefined} />}>
      <Plus searchParams={searchParams} />
    </Suspense>
  );
}
