"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui/button";
import { HomePill } from "@/components/ui/home-pill";
import { PaywallNotice, PlanForm } from "@/features/billing/components/paywall";
import { usePlan, type PlanState } from "@/features/billing/hooks/use-plan";
import { offerFor, plusInOneLine, type Door, type PlusFriend } from "@/features/billing/offer";
import { cast, goLabel, isReady, type CastId } from "@/features/characters/cast";
import { JellyStage } from "@/features/jelly/components/jelly-stage";
import type { Beat } from "@/features/jelly/stage/director";
import { track } from "@/lib/analytics";
import { checkout, manageBilling } from "./actions";
import { PlusFriends } from "./plus-friends";

/** The friend the visitor came for, on their own wall: beside the offer on wide screens, above it on a phone. */
const plusBeat = (friend: CastId): Beat => ({
  id: `plus-${friend}`,
  cast: [friend],
  world: friend,
  word: "Plus",
  wide: { x: 0.5, y: 0.02, size: 0.44 },
  narrow: { x: 0, y: 0.56, size: 0.22 },
  mood: "encouraging",
});

const notices = {
  cancelled: "Checkout closed. Nothing was charged.",
  error: "Checkout didn’t open. Try again in a moment.",
  billing: "Couldn’t open billing. Try again in a moment.",
} as const;

/**
 * Checkout notices are for someone who isn't Plus yet (once Plus, checkout is behind them); the billing notice is
 * only ever for Plus, since only Plus has a billing page to open.
 */
function shownNotice(notice: Props["notice"], plan: PlanState): Props["notice"] {
  if (notice === "billing") return notice;
  return plan === "plus" ? undefined : notice;
}

/** What a member sees instead of the plans: the friend they came for, or Sterling if that one isn't ready yet. */
function AlreadyPlus({ friend }: { friend: CastId }) {
  const { id, name } = isReady(friend) ? cast[friend] : cast.sterling;
  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-lg">You have Plus. {name}’s ready when you are.</p>
      <Link href={`/talk/${id}`} data-world={id} className={buttonClass({ size: "lg" })}>
        {goLabel(id)}
      </Link>
      <form action={manageBilling}>
        <ManageButton />
      </form>
    </div>
  );
}

/** Opens Stripe's portal: cancel, change card, see invoices. Quiet, so it never competes with the call. */
function ManageButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClass({ kind: "quiet", size: "md" })}>
      {pending ? "Opening billing…" : "Manage or cancel Plus"}
    </button>
  );
}

/** Counts a paywall view once the plan is known to be Free: with Plus this page is billing, not a paywall. */
function usePaywallViewed(door: Door, plan: PlanState) {
  useEffect(() => {
    if (door && plan === "free") track("paywall_viewed", { source: door });
  }, [door, plan]);
}

/** The first words: the offer, or for a member the news that it is theirs. */
function Opening({ friend, door, plus }: { friend: PlusFriend; door: Door; plus: boolean }) {
  const { title, promise } = offerFor(friend, door);
  const theirs = plus && isReady(friend);
  return (
    <>
      <h1 className="font-display text-5xl leading-none font-semibold text-balance md:text-7xl">
        {theirs ? `${cast[friend].name} is out.` : title}
      </h1>
      {!theirs && <p className="text-xl text-pretty md:text-2xl">{promise}</p>}
      {!plus && <p className="text-pretty text-world-muted">{plusInOneLine}</p>}
    </>
  );
}

type Props = {
  notice: keyof typeof notices | undefined;
  /** Whose "Unlock" led here, or Sterling. */
  friend: PlusFriend;
  door: Door;
  /** What changes for the learner: shown to visitors, not to someone who already has it. */
  benefits?: ReactNode;
  /** The comparison and the questions, for everyone. Missing while the page streams in, and then so is all below. */
  children?: ReactNode;
};

export function PlusStage({ notice, friend, door, benefits, children }: Props) {
  const { plan } = usePlan();
  usePaywallViewed(door, plan);
  const plus = plan === "plus";
  const shown = shownNotice(notice, plan);
  return (
    <div data-world={friend} className="relative flex min-h-dvh flex-col bg-world-wall text-world-ink">
      <JellyStage beat={plusBeat(friend)} scrollsWithPage />
      <HomePill />
      <main className="pointer-events-none relative z-10 flex-1 px-6 pt-64 pb-16 md:px-16 md:pt-16">
        {/* At least a screen tall beside the character, so what follows starts below its stage. */}
        <div className="flex flex-col items-start md:min-h-svh">
          <div className="pointer-events-auto flex w-full max-w-xl flex-col gap-6">
            <Opening friend={friend} door={door} plus={plus} />
            <section
              id="plans"
              aria-label="Plans"
              className="jelly-surface flex scroll-mt-6 flex-col gap-4 p-5 jelly-card jelly-panel"
            >
              {shown && <PaywallNotice>{notices[shown]}</PaywallNotice>}
              {plus ? (
                <AlreadyPlus friend={friend} />
              ) : (
                <PlanForm action={checkout} friend={friend} waiting={!children} />
              )}
            </section>
            <Link
              href="/talk/pip"
              className="w-fit font-semibold text-world-muted underline underline-offset-4"
            >
              {plus ? "Talk to Pip instead" : "Not now, back to Pip"}
            </Link>
          </div>
        </div>
        {children && (
          <div className="pointer-events-auto flex max-w-6xl flex-col gap-24 pt-24 md:pt-0">
            {!plus && benefits}
            <PlusFriends plus={plus} />
            {children}
            {!plus && (
              <a href="#plans" className={`w-fit ${buttonClass({ size: "lg" })}`}>
                See the plans
              </a>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
