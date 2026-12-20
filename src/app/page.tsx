import Link from "next/link";
import type { ReactNode } from "react";
import {
  formatUsd,
  FREE_CALL_SECONDS,
  plusPlans,
  TRIAL_DAYS,
  yearlyPerMonth,
} from "@/features/billing/plans";
import { cast, lockedCast, type CastId } from "@/features/characters/cast";
import { LandingStory } from "./landing-story";

const freeMinutes = FREE_CALL_SECONDS / 60;

type SceneProps = {
  id: string;
  world: CastId;
  /** Where the text stands on wide screens: opposite the character. On a phone it always sits at the bottom. */
  side: "left" | "right" | "top";
  children: ReactNode;
};

const placeText = {
  left: "md:justify-center md:pt-28",
  right: "md:items-end md:justify-center md:pt-28",
  top: "md:items-center md:justify-start md:pt-32 md:text-center",
};

/**
 * One chapter of the story: a full screen of wall, with the text on one side and the stage showing through the
 * rest. Only the text takes touches, so the characters behind can be poked everywhere else.
 */
function Scene({ id, world, side, children }: SceneProps) {
  return (
    <section
      id={id}
      data-beat={id}
      data-world={world}
      aria-labelledby={`${id}-title`}
      className={`pointer-events-none flex min-h-svh flex-col justify-end px-6 pt-80 pb-32 md:px-16 md:pb-24 ${placeText[side]}`}
    >
      <div className="pointer-events-auto flex max-w-lg flex-col gap-5">{children}</div>
    </section>
  );
}

function TalkButton({ children }: { children: ReactNode }) {
  return (
    <Link
      href="/talk/pip"
      data-world="pip"
      className="jelly-surface inline-flex min-h-14 w-fit jelly items-center px-8 font-display text-xl font-semibold"
    >
      {children}
    </Link>
  );
}

function LockIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

const title = "font-display text-4xl leading-none font-semibold text-balance md:text-6xl";
const lead = "text-lg text-pretty text-world-muted md:text-xl";

/** A Plus character's chapter: who they are, what they practise, and that Plus unlocks them. */
function PlusScene({ id, side }: { id: Exclude<CastId, "pip">; side: "left" | "right" }) {
  const character = cast[id];
  return (
    <Scene id={id} world={id} side={side}>
      <p className="inline-flex w-fit items-center gap-1 rounded-full bg-world-ink px-3 py-1 text-sm font-semibold text-world-card">
        <LockIcon />
        With Plus
      </p>
      <h2 id={`${id}-title`} className={title}>
        {character.name}: {character.mode.toLowerCase()}
      </h2>
      <p className={lead}>{character.pitch}</p>
    </Scene>
  );
}

/** The last chapter: Pip again, the prices (from the plans, never copied) and the call. */
function StartScene() {
  return (
    <Scene id="start" world="pip" side="left">
      <h2 id="start-title" className={title}>
        Start with Pip. It’s free.
      </h2>
      <p className={lead}>
        {freeMinutes} minutes a day with Pip, no sign-up. Plus brings{" "}
        {lockedCast.map((c) => c.name).join(", ")}, longer calls and the full report after every one.
      </p>
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-md bg-world-card p-4 shadow-raised">
          <dt className="text-sm font-semibold text-world-muted">Yearly</dt>
          <dd className="font-display text-2xl font-semibold">{formatUsd(plusPlans.yearly.priceUsd)}</dd>
          <dd className="text-sm text-world-muted">{yearlyPerMonth()} a month</dd>
        </div>
        <div className="rounded-md bg-world-card p-4 shadow-raised">
          <dt className="text-sm font-semibold text-world-muted">Monthly</dt>
          <dd className="font-display text-2xl font-semibold">{formatUsd(plusPlans.monthly.priceUsd)}</dd>
          <dd className="text-sm text-world-muted">a month</dd>
        </div>
      </dl>
      <p className="text-sm font-semibold text-world-muted">
        {TRIAL_DAYS} days free, cancel anytime, a reminder before the trial ends.
      </p>
      <TalkButton>Talk to Pip</TalkButton>
    </Scene>
  );
}

/**
 * The landing (DESIGN.md §1, "show, don't explain"): Pip says hello, shows what a call is like and what you get
 * after it, then splits into the cast, who each step forward, and Pip comes back to start a call.
 */
export default function Home() {
  return (
    <LandingStory>
      <Scene id="hello" world="pip" side="left">
        <h1
          id="hello-title"
          className="font-display text-5xl leading-none font-semibold text-balance md:text-7xl"
        >
          Say it out loud. Pip’s listening.
        </h1>
        <p className={lead}>
          {freeMinutes} minutes of real talk, then 3 fixes to your own English. No sign-up.
        </p>
        <TalkButton>Talk to Pip</TalkButton>
        <p className="text-sm font-semibold text-world-muted">
          Free, uses your microphone. Give Pip a poke first.
        </p>
      </Scene>

      <Scene id="talk" world="pip" side="right">
        <p className="font-display text-lg font-semibold text-world-muted">1 · Talk</p>
        <h2 id="talk-title" className={title}>
          Chat about your day, out loud.
        </h2>
        <p className={lead}>Pip asks, listens and laughs at your jokes. No scripts, no flashcards.</p>
        <ol aria-label="A sample chat" className="flex flex-col gap-2">
          <li className="w-fit max-w-xs rounded-md bg-world-card px-4 py-2 font-semibold shadow-raised">
            So what did you do this weekend?
          </li>
          <li className="w-fit max-w-xs self-end rounded-md bg-world-ink px-4 py-2 font-semibold text-world-card">
            I goed to the market with my sister.
          </li>
        </ol>
      </Scene>

      <Scene id="fixes" world="pip" side="left">
        <p className="font-display text-lg font-semibold text-world-muted">2 · Fix</p>
        <h2 id="fixes-title" className={title}>
          Then see what to say better.
        </h2>
        <p className={lead}>3 fixes from your own sentences, each with the better way to say it.</p>
        <figure className="rounded-md bg-world-card p-5 shadow-raised">
          <p className="text-world-muted line-through">I goed to the market.</p>
          <p className="font-display text-2xl font-semibold text-success">I went to the market.</p>
          <figcaption className="mt-2 text-sm text-world-muted">
            “Go” is irregular: went, not goed.
          </figcaption>
        </figure>
      </Scene>

      <Scene id="cast" world="pip" side="top">
        <h2 id="cast-title" className={title}>
          Pip has friends.
        </h2>
        <p className={lead}>Each one practises something different. Poke them, drag them, squish them.</p>
      </Scene>

      <PlusScene id="sterling" side="left" />
      <PlusScene id="bloop" side="right" />
      <PlusScene id="miso" side="left" />

      <StartScene />
    </LandingStory>
  );
}
