import type { ReactNode } from "react";
import {
  formatUsd,
  FREE_CALL_SECONDS,
  FREE_SECONDS_PER_DAY,
  PLUS_CALL_SECONDS,
  PLUS_SECONDS_PER_DAY,
  PLUS_SECONDS_PER_MONTH,
  plusPlans,
  TRIAL_DAYS,
} from "@/features/billing/plans";
import { cast, castIds, isReady } from "@/features/characters/cast";
import { PricingSection } from "./pricing-section";

const names = (friends: readonly { name: string }[]) =>
  new Intl.ListFormat("en").format(friends.map(({ name }) => name));

/** Who is ready today (a call, or Bloop's game): friends still on the way are in plus-friends.tsx, never counted. */
const ready = castIds.filter(isReady).map((id) => cast[id]);
const { yearly, monthly } = plusPlans;

type Row = { about: string; free: ReactNode; plus: ReactNode };

/** What each plan really gives, in step with `planLimits` (voice-call.ts) and `toResult` (call-feedback.ts). */
const rows: readonly Row[] = [
  {
    about: "Price",
    free: (
      <>
        Nothing
        <Aside>No sign-up either</Aside>
      </>
    ),
    plus: (
      <>
        {formatUsd(yearly.priceUsd)} a {yearly.interval} or {formatUsd(monthly.priceUsd)} a {monthly.interval}
        <Aside>The first {TRIAL_DAYS} days are free</Aside>
      </>
    ),
  },
  {
    about: "Who you practise with",
    free: names(ready.filter(({ tier }) => tier === "free")),
    plus: names(ready),
  },
  {
    about: "Each call",
    free: `Up to ${FREE_CALL_SECONDS / 60} minutes`,
    plus: (
      <>
        Up to {PLUS_CALL_SECONDS / 60} minutes
        <Aside>Starting a call uses its full length</Aside>
      </>
    ),
  },
  {
    about: "Your minutes",
    free: `${FREE_SECONDS_PER_DAY / 60} a day`,
    plus: `${PLUS_SECONDS_PER_MONTH / 60} a month, up to ${PLUS_SECONDS_PER_DAY / 60} a day`,
  },
  {
    about: "After a call",
    free: "Your fixes, your best line and your filler words",
    plus: "All of that, and the full report: fluency, grammar, vocabulary and what to practise next",
  },
];

function Aside({ children }: { children: ReactNode }) {
  return <span className="mt-1 block text-sm font-normal text-world-muted">{children}</span>;
}

const cell = "border-t-2 border-world-soft px-3 py-4 align-top md:px-5";

/** Free and Plus in one table. The Plus column stands on the tint of a picked plan, as in the form above it. */
export function PlanComparison() {
  return (
    <PricingSection id="comparison" title="Free and Plus, side by side">
      <div className="jelly-surface p-3 pt-5 jelly-card jelly-panel md:p-5 md:pt-6">
        <table
          aria-labelledby="comparison"
          className="w-full table-fixed border-separate border-spacing-0 text-left md:text-lg"
        >
          <thead className="font-display text-2xl">
            <tr>
              {/* Narrow labels on a phone, so the longer Plus column gets the room. */}
              <td className="w-1/5 md:w-1/4" />
              <th scope="col" className="w-1/3 px-3 py-3 font-semibold md:px-5">
                Free
              </th>
              <th scope="col" className="rounded-t-md bg-world-tint px-3 py-3 font-semibold md:px-5">
                Plus
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ about, free, plus }) => (
              <tr key={about} className="group">
                <th
                  scope="row"
                  className="border-t-2 border-world-soft py-4 pr-2 align-top text-sm font-semibold text-world-muted md:text-base"
                >
                  {about}
                </th>
                <td className={cell}>{free}</td>
                <td className={`${cell} bg-world-tint font-semibold group-last:rounded-b-md`}>{plus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PricingSection>
  );
}
