"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui/button";
import type { CastId } from "@/features/characters/cast";
import { formatUsd, plusPlans, TRIAL_DAYS, yearlyPerMonth, type PlanId } from "@/features/billing/plans";

const choices: readonly { id: PlanId; title: string; price: string; detail: string }[] = [
  {
    id: "yearly",
    title: "Yearly",
    price: formatUsd(plusPlans.yearly.priceUsd),
    detail: `${yearlyPerMonth()} a month`,
  },
  { id: "monthly", title: "Monthly", price: formatUsd(plusPlans.monthly.priceUsd), detail: "a month" },
];

/** What the trial turns into, said plainly under the button for the plan picked. */
function afterTrial(plan: PlanId): string {
  const { priceUsd, interval } = plusPlans[plan];
  return `Nothing to pay today. Then ${formatUsd(priceUsd)} a ${interval}. Cancel anytime; you get a reminder before the trial ends.`;
}

function Submit({ world }: { world: CastId }) {
  const { pending } = useFormStatus();
  return (
    // Its own world: inside a jelly card the card's colours would otherwise reach the button.
    <button
      type="submit"
      data-world={world}
      disabled={pending}
      className={`${buttonClass({ size: "lg" })} w-full`}
    >
      {pending ? "Opening checkout…" : `Start ${TRIAL_DAYS} days free`}
    </button>
  );
}

/** The two plans as one radio group: yearly first and picked, because it's what most learners should choose. */
type FormProps = { action: (formData: FormData) => Promise<void>; world: CastId };

export function PlanForm({ action, world }: FormProps) {
  const [plan, setPlan] = useState<PlanId>("yearly");
  return (
    <form action={action} className="flex flex-col gap-4">
      <fieldset className="grid grid-cols-2 gap-3">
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
      <Submit world={world} />
      <p className="text-sm text-pretty text-world-muted">{afterTrial(plan)}</p>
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
