"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui/button";
import { PrivacyLink } from "@/components/ui/privacy-link";
import type { PlusFriend } from "@/features/billing/offer";
import {
  formatUsd,
  plusPlans,
  TRIAL_DAYS,
  trialEndsOn,
  yearlyPerMonth,
  type PlanId,
} from "@/features/billing/plans";
import { analyticsId, track } from "@/lib/analytics";

const choices: readonly { id: PlanId; title: string; price: string; detail: string }[] = [
  {
    id: "yearly",
    title: "Yearly",
    price: formatUsd(plusPlans.yearly.priceUsd),
    detail: `${yearlyPerMonth()} a month`,
  },
  { id: "monthly", title: "Monthly", price: formatUsd(plusPlans.monthly.priceUsd), detail: "a month" },
];

const noSubscription = () => () => undefined;
/**
 * The trial's last day, from the browser's clock: /plus is prerendered, so a date worked out on the server would be
 * the build's. The server (and the first paint) says "for 7 days" instead.
 */
function useTrialEnd(): string | null {
  return useSyncExternalStore(
    noSubscription,
    () => trialEndsOn(new Date()),
    () => null,
  );
}

/** This browser's PostHog id, posted with the form so the payment joins this visit; empty when analytics is off. */
function useAnalyticsId(): string {
  return useSyncExternalStore(
    noSubscription,
    () => analyticsId() ?? "",
    () => "",
  );
}

/**
 * What the trial turns into, said plainly under the button for the plan picked. Only what is true: the date of the
 * first charge and how to avoid it. Stripe sends no trial reminder in test mode, and for a 7-day trial only at signup,
 * so we promise none.
 */
function afterTrial(plan: PlanId, endsOn: string | null): string {
  const { priceUsd, interval } = plusPlans[plan];
  const free = endsOn ? `Free until ${endsOn}` : `Free for ${TRIAL_DAYS} days`;
  const cancel = endsOn ? "Cancel before then" : `Cancel before day ${TRIAL_DAYS}`;
  return `Nothing to pay today. ${free}, then ${formatUsd(priceUsd)} a ${interval}. ${cancel} and you pay nothing; cancel any time from this page.`;
}

function Submit({ friend, waiting }: { friend: PlusFriend; waiting: boolean }) {
  const { pending } = useFormStatus();
  return (
    // Its own world: inside a jelly card the card's colours would otherwise reach the button.
    <button
      type="submit"
      data-world={friend}
      disabled={pending || waiting}
      className={`${buttonClass({ size: "lg" })} w-full`}
    >
      {pending ? "Opening checkout…" : `Start ${TRIAL_DAYS} days free`}
    </button>
  );
}

/** The two plans as one radio group: yearly first and picked, because it's what most learners should choose. */
type FormProps = {
  action: (formData: FormData) => Promise<void>;
  /** Who the paywall is about: the button wears their colour, and checkout brings the visitor back to them. */
  friend: PlusFriend;
  /**
   * Shown while the page streams in: the plans are there to read but can't be picked yet, because the form that
   * arrives replaces this one and would quietly put a tapped Monthly back to Yearly.
   */
  waiting?: boolean;
};

export function PlanForm({ action, friend, waiting = false }: FormProps) {
  const [plan, setPlan] = useState<PlanId>("yearly");
  const endsOn = useTrialEnd();
  const visitId = useAnalyticsId();
  return (
    <form
      action={action}
      onSubmit={() => track("checkout_started", { plan })}
      className="flex flex-col gap-4"
    >
      <input type="hidden" name="analytics_id" value={visitId} />
      <input type="hidden" name="friend" value={friend} />
      <fieldset disabled={waiting} className="grid grid-cols-2 gap-3">
        <legend className="sr-only">Choose a plan</legend>
        {choices.map((choice) => (
          <label
            key={choice.id}
            className="flex cursor-pointer flex-col gap-1 rounded-md border-2 border-world-soft bg-world-card p-4 transition-colors duration-fast has-checked:border-world-ink has-checked:bg-world-tint has-focus-visible:outline-2 has-focus-visible:outline-focus"
          >
            <input
              type="radio"
              name="plan"
              value={choice.id}
              checked={plan === choice.id}
              onChange={() => setPlan(choice.id)}
              className="sr-only"
            />
            <span className="text-sm font-semibold text-world-muted">{choice.title}</span>
            <span className="font-display text-3xl font-semibold">{choice.price}</span>
            <span className="text-sm text-world-muted">{choice.detail}</span>
          </label>
        ))}
      </fieldset>
      <Submit friend={friend} waiting={waiting} />
      <p className="text-sm text-pretty text-world-muted">
        {afterTrial(plan, endsOn)} <PrivacyLink>Privacy</PrivacyLink>
      </p>
    </form>
  );
}

/** One line above the plans when the visitor comes back from Stripe without paying, or checkout wouldn't open. */
export function PaywallNotice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-md bg-world-tint px-4 py-3 font-semibold">
      {children}
    </p>
  );
}
