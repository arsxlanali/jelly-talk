"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui/button";
import { HomePill } from "@/components/ui/home-pill";
import { PaywallNotice, PlanForm } from "@/features/billing/components/paywall";
import { usePlan, type PlanState } from "@/features/billing/hooks/use-plan";
import { PLUS_CALL_SECONDS, PLUS_SECONDS_PER_DAY, PLUS_SECONDS_PER_MONTH } from "@/features/billing/plans";
import { cast, comingCast, takesCalls, type CastId } from "@/features/characters/cast";
import { JellyStage } from "@/features/jelly/components/jelly-stage";
import type { Beat } from "@/features/jelly/stage/director";
import { track } from "@/lib/analytics";
import type { BrowserEvents } from "@/lib/analytics-events";
import { checkout, manageBilling } from "./actions";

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

const { sterling } = cast;

/**
 * Checkout notices are for someone who isn't Plus yet (once Plus, checkout is behind them); the billing notice is
 * only ever for Plus, since only Plus has a billing page to open.
 */
function shownNotice(notice: Props["notice"], plan: PlanState): Props["notice"] {
  if (notice === "billing") return notice;
  return plan === "plus" ? undefined : notice;
}

/** The offer, or for a member the news that it is theirs. A friend who can't take calls is on the way for both. */
function titleFor(friend: CastId, plan: PlanState): string {
  const { name } = cast[friend];
  if (!takesCalls(friend)) return `${name} is on the way.`;
  return plan === "plus" ? `${name} is out.` : `Let ${name} out.`;
}

/** Who takes calls with Plus today, and who is on the way: never sell a friend who can't answer yet. */
function WhatYouGet({ friend }: { friend: CastId }) {
  const coming = comingCast.map(({ name }) => name).join(" and ");
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5 text-lg marker:text-world-muted">
      <li>
        {sterling.name}, for {sterling.mode.toLowerCase()}, ready today.{" "}
        {friend === "sterling" ? `${coming} are joining soon.` : `${coming} join as soon as they’re ready.`}
      </li>
      <li>
        {PLUS_SECONDS_PER_MONTH / 60} minutes of calls a month, up to {PLUS_SECONDS_PER_DAY / 60} a day, each
        call up to {PLUS_CALL_SECONDS / 60} minutes.
      </li>
      <li>The full report after every call: fluency, grammar, vocabulary and what to practise next.</li>
    </ul>
  );
}

function AlreadyPlus() {
  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-lg">You have Plus. {sterling.name}’s ready when you are.</p>
      <Link href="/talk/sterling" data-world="sterling" className={buttonClass({ size: "lg" })}>
        Talk to {sterling.name}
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

type Source = BrowserEvents["paywall_viewed"]["source"] | undefined;

/** Counts a paywall view once the plan is known to be Free: with Plus this page is billing, not a paywall. */
function usePaywallViewed(source: Source, plan: PlanState) {
  useEffect(() => {
    if (source && plan === "free") track("paywall_viewed", { source });
  }, [source, plan]);
}

type Props = {
  notice: keyof typeof notices | undefined;
  friend: CastId;
  /** Which door led here; undefined when this isn't a new view (the loading fallback, or back from Stripe). */
  source: Source;
  /** What follows the first screen, on the plain wall below the character. Missing while the page streams in. */
  children?: ReactNode;
};

export function PlusStage({ notice, friend, source, children }: Props) {
  const { plan } = usePlan();
  usePaywallViewed(source, plan);
  const shown = shownNotice(notice, plan);
  return (
    <div data-world={friend} className="relative flex min-h-dvh flex-col bg-world-wall text-world-ink">
      <JellyStage beat={plusBeat(friend)} scrollsWithPage />
      <HomePill />
      <main className="pointer-events-none relative z-10 flex-1 px-6 pt-64 pb-16 md:px-16 md:pt-16">
        {/* At least a screen tall beside the character, so what follows starts below its stage. */}
        <div className="flex flex-col items-start md:min-h-svh">
          <div className="pointer-events-auto flex max-w-xl flex-col gap-6">
            <h1 className="font-display text-5xl leading-none font-semibold text-balance md:text-7xl">
              {titleFor(friend, plan)}
            </h1>
            <WhatYouGet friend={friend} />
            <section
              aria-label="Plans"
              className="jelly-surface flex flex-col gap-4 p-5 jelly-card jelly-panel"
            >
              {shown && <PaywallNotice>{notices[shown]}</PaywallNotice>}
              {plan === "plus" ? <AlreadyPlus /> : <PlanForm action={checkout} world={friend} />}
            </section>
            <Link
              href="/talk/pip"
              className="w-fit font-semibold text-world-muted underline underline-offset-4"
            >
              {plan === "plus" ? "Talk to Pip instead" : "Not now, back to Pip"}
            </Link>
          </div>
        </div>
        {children && (
          <div className="pointer-events-auto flex max-w-6xl flex-col gap-24 pt-24 md:pt-0">{children}</div>
        )}
      </main>
    </div>
  );
}
