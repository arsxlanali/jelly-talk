import {
  formatUsd,
  PLUS_CALL_SECONDS,
  PLUS_SECONDS_PER_DAY,
  PLUS_SECONDS_PER_MONTH,
  plusPlans,
  TRIAL_DAYS,
} from "@/features/billing/plans";
import { comingCast } from "@/features/characters/cast";
import { PricingSection } from "./pricing-section";

const { yearly, monthly } = plusPlans;
const coming = new Intl.ListFormat("en").format(comingCast.map(({ name }) => name));

/**
 * What people ask before they pay, and after. Every answer describes the code as it is (the trial in checkout.ts, the
 * limits in voice-call.ts and its migration, accounts in account.ts): change them together.
 */
const questions: readonly { ask: string; answer: string }[] = [
  {
    ask: `What happens after the ${TRIAL_DAYS} free days?`,
    answer: `Stripe charges your card for the plan you picked, ${formatUsd(yearly.priceUsd)} a ${yearly.interval} or ${formatUsd(monthly.priceUsd)} a ${monthly.interval}, and it renews until you cancel. Cancel during the free days and you pay nothing.`,
  },
  {
    ask: "How do I cancel?",
    answer:
      "Open this page in the browser where you have Plus and press “Manage or cancel Plus”. It takes you to Stripe’s billing page, where you can cancel yourself.",
  },
  {
    ask: "What if I run out of minutes?",
    answer: `Calls stop until your minutes come back, and you’re never charged for extra ones. With Plus, the ${PLUS_SECONDS_PER_DAY / 60} for the day are back the next day and the ${PLUS_SECONDS_PER_MONTH / 60} for the month on the 1st. The free call is back every day, and all of it goes by UTC time.`,
  },
  {
    ask: "Does hanging up early save minutes?",
    answer: `No. Starting a call uses its full length, up to ${PLUS_CALL_SECONDS / 60} minutes with Plus, even if you hang up sooner.`,
  },
  {
    ask: "Do I need an account to get Plus?",
    answer:
      "No, but without one Plus lives only in this browser. Press “Sign in” at the top of this page to tie it to your Google account. On another device, sign in with the same account before your first call there.",
  },
  {
    ask: `Will ${coming} cost extra?`,
    answer: `No. ${coming} can’t take calls yet; when they can, they’re part of Plus and use the same minutes.`,
  },
];

function Chevron() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-6 shrink-0 transition-transform duration-base ease-standard group-open:rotate-180 motion-reduce:transition-none"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/** Native disclosures: they open without JavaScript and can be found with the browser's own search. */
export function PlusQuestions() {
  return (
    <PricingSection id="questions" title="Trial, minutes and cancelling">
      <div className="flex flex-col border-b border-world-rim">
        {questions.map(({ ask, answer }) => (
          <details key={ask} className="group border-t border-world-rim">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 marker:hidden">
              <h3 className="font-display text-xl leading-tight font-semibold">{ask}</h3>
              <Chevron />
            </summary>
            <p className="max-w-xl pb-6 text-lg">{answer}</p>
          </details>
        ))}
      </div>
    </PricingSection>
  );
}
