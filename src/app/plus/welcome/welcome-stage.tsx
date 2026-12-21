"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClass } from "@/components/ui/button";
import { HomePill } from "@/components/ui/home-pill";
import { usePlan } from "@/features/billing/hooks/use-plan";
import type { PlusFriend } from "@/features/billing/offer";
import { cast, goLabel } from "@/features/characters/cast";
import type { Mood } from "@/features/jelly/brain/expressions";
import { JellyStage } from "@/features/jelly/components/jelly-stage";
import type { Beat } from "@/features/jelly/stage/director";

/** Each friend's own hello: the giant word behind them, and what is waiting now that Plus is on. */
const hellos: Record<PlusFriend, { word: string; next: string }> = {
  sterling: { word: "Hired!", next: "Your next interview starts whenever you do." },
  bloop: { word: "Boing!", next: "Sixteen words are waiting for your ear." },
  miso: { word: "Arrived!", next: "Where to first, the café or the hotel?" },
};

const welcomeBeat = (friend: PlusFriend, mood: Mood): Beat => ({
  id: `welcome-${mood}`,
  cast: [friend],
  world: friend,
  word: hellos[friend].word,
  wide: { x: 0.62, y: 0.02, size: 0.44 },
  narrow: { x: 0, y: 0.56, size: 0.22 },
  mood,
});

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="status" className="flex flex-col items-start gap-5">
      <h1 className="font-display text-5xl leading-none font-semibold text-balance md:text-7xl">{title}</h1>
      {children}
    </div>
  );
}

/** The friend the visitor came for, let out as soon as the server says Plus. */
export function WelcomeStage({ friend }: { friend: PlusFriend }) {
  const { plan, gaveUp, checkAgain } = usePlan({ waitForPlus: true });
  const unlocked = plan === "plus";
  const { name } = cast[friend];
  return (
    <div data-world={friend} className="relative flex min-h-dvh flex-col bg-world-wall text-world-ink">
      <JellyStage
        beat={welcomeBeat(friend, unlocked ? "happy" : gaveUp ? "encouraging" : "thinking")}
        scrollsWithPage
      />
      <HomePill />
      <main className="pointer-events-none relative z-10 flex flex-1 px-6 pt-64 pb-16 md:items-center md:px-16 md:pt-0 md:pb-28">
        <div className="pointer-events-auto max-w-xl">
          {unlocked ? (
            <Message title={`${name}’s in.`}>
              <p className="text-lg">Plus is on. {hellos[friend].next}</p>
              <Link href={`/talk/${friend}`} className={buttonClass({ size: "lg" })}>
                {goLabel(friend)}
              </Link>
              {/* Whoever paid to read their report gets to it from here: it opens with the plan. */}
              <Link href="/practice" className="font-semibold underline underline-offset-4">
                Read your full reports
              </Link>
            </Message>
          ) : gaveUp ? (
            <Message title="Almost there">
              <p className="text-lg">
                If you just finished checkout, Plus is on its way. It usually arrives within a few seconds.
              </p>
              <button type="button" className={buttonClass({ size: "lg" })} onClick={checkAgain}>
                Check again
              </button>
            </Message>
          ) : (
            <Message title={`Unlocking ${name}…`}>
              <p className="text-lg text-world-muted">Confirming your trial with Stripe.</p>
            </Message>
          )}
        </div>
      </main>
    </div>
  );
}
