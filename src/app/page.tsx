import Link from "next/link";
import type { ReactNode } from "react";
import {
  formatUsd,
  FREE_CALL_SECONDS,
  PLUS_CALL_SECONDS,
  plusPlans,
  TRIAL_DAYS,
  yearlyPerMonth,
} from "@/features/billing/plans";
import { cast, castIds, comingCast, lockedCast, takesCalls, type CastId } from "@/features/characters/cast";
import { buttonClass } from "@/components/ui/button";
import { PrivacyLink } from "@/components/ui/privacy-link";
import { ForPlan, FriendButton, LandingStory, RollCall } from "./landing-story";

const freeMinutes = FREE_CALL_SECONDS / 60;

type SceneProps = {
  id: string;
  world: CastId;
  /**
   * Where the text stands on wide screens: opposite the character. On a phone it always sits at the bottom.
   * `ends`: the heading at the top and the card at the bottom, leaving the middle to a character select.
   */
  side: "left" | "right" | "ends";
  /** How long the chapter holds: a normal chapter, the roll call, or the end (no hold). */
  hold?: "chapter" | "roll-call" | "end";
  children: ReactNode;
};

const placeText = {
  left: "md:justify-center",
  right: "md:items-end md:justify-center",
  ends: "items-center text-center",
};

const holdText = {
  left: "max-w-lg",
  right: "max-w-lg",
  ends: "h-full w-full max-w-2xl items-center justify-between",
};

const holdFor = { chapter: "chapter", "roll-call": "chapter-long", end: "min-h-svh snap-start" };

/**
 * One chapter of the story. Its text is pinned to the screen (sticky) while the chapter scrolls by, so it holds
 * still to be read while the cast acts, then moves on. Only the text takes touches, so the characters behind can be
 * poked everywhere else; headings and cards are solid to the cast, which gets pushed and squashed by them.
 */
function Scene({ id, world, side, hold = "chapter", children }: SceneProps) {
  const pinned = hold !== "end";
  return (
    <section
      id={id}
      data-beat={id}
      data-world={world}
      data-roll-call={hold === "roll-call" ? "" : undefined}
      aria-labelledby={`${id}-title`}
      className={`pointer-events-none ${holdFor[hold]}`}
    >
      <div
        className={`flex flex-col justify-end px-6 pb-28 md:px-16 md:pt-28 md:pb-24 ${pinned ? "sticky top-0 h-svh pt-24" : "min-h-svh pt-80"} ${placeText[side]}`}
      >
        <div className={`pointer-events-auto flex flex-col gap-4 ${holdText[side]}`}>{children}</div>
      </div>
      {hold === "roll-call" &&
        castIds.map((id, i) => (
          // The middle of friend i's screen of scrolling (rollCallAt in landing-story.tsx splits it evenly).
          <span key={id} aria-hidden className="roll-stop" style={{ top: `${(i + 0.5) * 100}svh` }} />
        ))}
    </section>
  );
}

/** A paragraph's glossy pale jelly card: easy to read on any wall, and solid to the cast. */
function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      data-jelly-obstacle
      className={`jelly-surface flex jelly-press flex-col gap-4 p-5 pt-6 text-lg text-pretty jelly-card jelly-panel md:text-xl ${className}`}
    >
      {children}
    </div>
  );
}

function Title({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      data-jelly-obstacle
      className="w-fit font-display text-4xl leading-none font-semibold text-balance md:text-6xl"
    >
      {children}
    </h2>
  );
}

function TalkButton({ children }: { children: ReactNode }) {
  return (
    <Link href="/talk" data-world="pip" className={`w-fit ${buttonClass({ size: "lg" })}`}>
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

const eyebrow = "font-display text-lg font-semibold";

const pill =
  "inline-flex w-fit items-center gap-1 rounded-full bg-world-ink px-3 py-1 text-sm font-semibold text-world-card";

/** A Plus character's chapter: who they are, what they practise, and the way to them, or that they're not ready yet. */
function PlusScene({ id, side }: { id: Exclude<CastId, "pip">; side: "left" | "right" }) {
  const character = cast[id];
  const ready = takesCalls(id);
  return (
    <Scene id={id} world={id} side={side}>
      {ready ? (
        <ForPlan
          free={
            <p className={pill}>
              <LockIcon />
              With Plus
            </p>
          }
          plus={<p className={pill}>In your Plus</p>}
        />
      ) : (
        <p className={pill}>Coming soon to Plus</p>
      )}
      <Title id={`${id}-title`}>
        {character.name}: {character.mode.toLowerCase()}
      </Title>
      <Card>
        <p>{character.pitch}</p>
        {ready && <FriendButton id={id} />}
      </Card>
    </Scene>
  );
}

/** Everyone a member can call, side by side. */
function MemberButtons() {
  return (
    <div className="flex flex-wrap gap-3">
      <TalkButton>Talk to Pip</TalkButton>
      {lockedCast.map(({ id }) => takesCalls(id) && <FriendButton key={id} id={id} />)}
    </div>
  );
}

function HelloScene() {
  return (
    <Scene id="hello" world="pip" side="left">
      <h1
        id="hello-title"
        data-jelly-obstacle
        className="w-fit font-display text-5xl leading-none font-semibold text-balance md:text-7xl"
      >
        Say it out loud. Pip’s listening.
      </h1>
      <Card>
        <ForPlan
          free={
            <>
              <p>{freeMinutes} minutes of real talk, then 3 fixes to your own English. No sign-up.</p>
              <TalkButton>Talk to Pip</TalkButton>
              <p className="text-sm font-semibold text-world-muted">
                Free, uses your microphone. Give Pip a poke first.
              </p>
            </>
          }
          plus={
            <>
              <p>Up to {PLUS_CALL_SECONDS / 60} minutes a call, and the full report after it.</p>
              <MemberButtons />
            </>
          }
        />
      </Card>
    </Scene>
  );
}

function TalkScene() {
  return (
    <Scene id="talk" world="pip" side="right">
      <p className={eyebrow}>1 · Talk</p>
      <Title id="talk-title">Chat about your day, out loud.</Title>
      <Card>
        <p>Pip asks, listens and laughs at your jokes. No scripts, no flashcards.</p>
        <ol aria-label="A sample chat" className="flex flex-col gap-2 text-base">
          <li className="w-fit max-w-xs rounded-md bg-world-soft px-4 py-2 font-semibold">
            So what did you do this weekend?
          </li>
          <li className="w-fit max-w-xs self-end rounded-md bg-world-ink px-4 py-2 font-semibold text-world-card">
            I goed to the market with my sister.
          </li>
        </ol>
      </Card>
    </Scene>
  );
}

function FixesScene() {
  return (
    <Scene id="fixes" world="pip" side="left">
      <p className={eyebrow}>2 · Fix</p>
      <Title id="fixes-title">Then see what to say better.</Title>
      <Card>
        <p>3 fixes from your own sentences, each with the better way to say it.</p>
        <figure className="rounded-sm bg-world-tint p-4">
          <p className="text-base text-world-muted line-through">I goed to the market.</p>
          <p className="font-display text-2xl font-semibold text-success">I went to the market.</p>
          <figcaption className="mt-1 text-sm text-world-muted">
            “Go” is irregular: went, not goed.
          </figcaption>
        </figure>
      </Card>
    </Scene>
  );
}

/** The roll call: the row holds while each friend steps forward in turn (scroll-driven, see LandingStory). */
function CastScene() {
  return (
    <Scene id="cast" world="pip" side="ends" hold="roll-call">
      <div className="flex flex-col items-center gap-2">
        <Title id="cast-title">Pip has friends.</Title>
        <p className="text-lg font-semibold md:text-xl">Each one practises something different. Pick one.</p>
      </div>
      <RollCall />
    </Scene>
  );
}

/** What Plus adds and costs, from the plans, never copied. Only friends who take calls today are part of the offer. */
function PricesCard() {
  const ready = lockedCast.filter(({ id }) => takesCalls(id));
  return (
    <Card>
      <p>
        {freeMinutes} minutes a day with Pip, no sign-up. Plus adds {ready.map(({ name }) => name).join(", ")}
        , longer calls and the full report after every one.
      </p>
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-sm bg-world-tint p-4">
          <dt className="text-sm font-semibold text-world-muted">Yearly</dt>
          <dd className="font-display text-2xl font-semibold">{formatUsd(plusPlans.yearly.priceUsd)}</dd>
          <dd className="text-sm text-world-muted">{yearlyPerMonth()} a month</dd>
        </div>
        <div className="rounded-sm bg-world-tint p-4">
          <dt className="text-sm font-semibold text-world-muted">Monthly</dt>
          <dd className="font-display text-2xl font-semibold">{formatUsd(plusPlans.monthly.priceUsd)}</dd>
          <dd className="text-sm text-world-muted">a month</dd>
        </div>
      </dl>
      <p className="text-sm font-semibold text-world-muted">
        {TRIAL_DAYS} days free. Cancel before day {TRIAL_DAYS} and you pay nothing.{" "}
        <PrivacyLink>Privacy</PrivacyLink>
      </p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <TalkButton>Talk to Pip</TalkButton>
        <Link href="/plus" className="font-semibold underline underline-offset-4">
          Compare Free and Plus
        </Link>
      </div>
    </Card>
  );
}

/** The last chapter: Pip again, and the prices, or for a member simply who to talk to. */
function StartScene() {
  return (
    <Scene id="start" world="pip" side="left" hold="end">
      <Title id="start-title">
        <ForPlan free="Start with Pip. It’s free." plus="Who’s it going to be?" />
      </Title>
      <ForPlan
        free={<PricesCard />}
        plus={
          <Card>
            <p>
              {cast.pip.name} for {cast.pip.mode.toLowerCase()}, {cast.sterling.name} for{" "}
              {cast.sterling.mode.toLowerCase()}. {comingCast.map(({ name }) => name).join(" and ")} join your
              Plus as soon as they’re ready.
            </p>
            <MemberButtons />
          </Card>
        }
      />
    </Scene>
  );
}

/**
 * The landing (DESIGN.md §1, "show, don't explain"): Pip says hello, shows what a call is like and what you get
 * after it, then splits into the cast for a roll call, each Plus friend gets a chapter, and Pip comes back to start
 * a call.
 */
export default function Home() {
  return (
    <LandingStory>
      <HelloScene />
      <TalkScene />
      <FixesScene />
      <CastScene />
      <PlusScene id="sterling" side="left" />
      <PlusScene id="bloop" side="right" />
      <PlusScene id="miso" side="left" />
      <StartScene />
    </LandingStory>
  );
}
