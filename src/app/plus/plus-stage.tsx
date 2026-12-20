"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { HomePill } from "@/components/ui/home-pill";
import { PaywallNotice, PlanForm } from "@/features/billing/components/paywall";
import { usePlan } from "@/features/billing/hooks/use-plan";
import { PLUS_CALL_SECONDS, PLUS_SECONDS_PER_DAY } from "@/features/billing/plans";
import { cast } from "@/features/characters/cast";
import { JellyStage } from "@/features/jelly/components/jelly-stage";
import type { Beat } from "@/features/jelly/stage/director";
import { checkout } from "./actions";

/** Sterling, the friend Plus lets out today: beside the offer on wide screens, above it on a phone. */
const plusBeat: Beat = {
  id: "plus",
  cast: ["sterling"],
  world: "sterling",
  word: "Plus",
  wide: { x: 0.5, y: 0.02, size: 0.44 },
  narrow: { x: 0, y: 0.56, size: 0.22 },
  mood: "encouraging",
};

const notices = {
  cancelled: "Checkout closed. Nothing was charged.",
  error: "Checkout didn’t open. Try again in a moment.",
} as const;

const { sterling, bloop, miso } = cast;

function WhatYouGet() {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5 text-lg marker:text-world-muted">
      <li>
        {sterling.name}, for {sterling.mode.toLowerCase()}. {bloop.name} and {miso.name} are joining soon.
      </li>
      <li>
        Calls up to {PLUS_CALL_SECONDS / 60} minutes, and {PLUS_SECONDS_PER_DAY / 60} minutes a day.
      </li>
      <li>The full report after every call: fluency, grammar, vocabulary and what to practise next.</li>
    </ul>
  );
}

function AlreadyPlus() {
  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-lg">You have Plus. Everyone’s out and waiting.</p>
      <Link href="/talk/sterling" data-world="sterling" className={buttonClass({ size: "lg" })}>
        Talk to {sterling.name}
      </Link>
    </div>
  );
}

export function PlusStage({ notice }: { notice: keyof typeof notices | undefined }) {
  const { plan } = usePlan();
  return (
    <div data-world="sterling" className="relative flex min-h-dvh flex-col bg-world-wall text-world-ink">
      <JellyStage beat={plusBeat} />
      <HomePill />
      <main className="pointer-events-none relative z-10 flex-1 px-6 pt-64 pb-16 md:px-16 md:pt-16">
        <div className="pointer-events-auto flex max-w-xl flex-col gap-6">
          <h1 className="font-display text-5xl leading-none font-semibold text-balance md:text-7xl">
            Let {sterling.name} out.
          </h1>
          <WhatYouGet />
          <section
            aria-label="Plans"
            className="jelly-surface flex flex-col gap-4 p-5 jelly-card jelly-panel"
          >
            {notice && plan !== "plus" && <PaywallNotice>{notices[notice]}</PaywallNotice>}
            {plan === "plus" ? <AlreadyPlus /> : <PlanForm action={checkout} world="sterling" />}
          </section>
          <Link
            href="/talk/pip"
            className="w-fit font-semibold text-world-muted underline underline-offset-4"
          >
            Not now, back to Pip
          </Link>
        </div>
      </main>
    </div>
  );
}
