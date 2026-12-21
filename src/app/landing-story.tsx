"use client";

import Link from "next/link";
import { AccountControl } from "@/features/auth/components/account-control";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { usePlan } from "@/features/billing/hooks/use-plan";
import { ConsentBar } from "@/features/consent/components/consent-bar";
import { useConsent } from "@/features/consent/hooks/use-consent";
import {
  cast,
  castIds,
  goLabel,
  isReady,
  lockedIds,
  playsSoundGame,
  type CastId,
} from "@/features/characters/cast";
import { JellyStage, PlusPadlock } from "@/features/jelly/components/jelly-stage";
import { SpeechBubble } from "@/features/jelly/components/speech-bubble";
import { useTouchAnswers } from "@/features/jelly/hooks/use-touch-answers";
import type { Beat } from "@/features/jelly/stage/director";
import { Button, buttonClass } from "@/components/ui/button";
import { NamePlate } from "@/components/ui/name-plate";
import { SoundIcon, SoundOffIcon } from "@/components/ui/icons";
import { track } from "@/lib/analytics";
import { beats, openingBeat } from "./landing-beats";

/** What Pip's bar offers to talk about, one after another. */
const PIP_TOPICS = ["small talk", "your weekend", "ordering coffee", "a bad day"];
const TOPIC_EVERY_MS = 2600;

const noCall = () => undefined;

/** Which friend the roll call has reached, from how far through its chapter the reader has scrolled (0–1). */
function rollCallAt(progress: number): CastId | undefined {
  return castIds[Math.min(castIds.length - 1, Math.floor(progress * castIds.length))];
}

/** How far the reader has scrolled through a chapter that is taller than the screen: 0 at its top, 1 at its end. */
function progressThrough(section: HTMLElement): number {
  const rect = section.getBoundingClientRect();
  return Math.min(1, Math.max(0, -rect.top / Math.max(rect.height - innerHeight, 1)));
}

type Scene = { id: string; spotlight: CastId | undefined };

/**
 * The beat on stage: the last section whose top has scrolled above the middle of the screen, and in the roll call
 * the friend it has reached. Read once a frame at most, from the sections' `data-beat`, so the story's order lives
 * in the markup; state only changes when one of them does.
 */
function useActiveScene(story: RefObject<HTMLElement | null>): { beat: Beat; spotlight: CastId | undefined } {
  const [scene, setScene] = useState<Scene>({ id: openingBeat.id, spotlight: undefined });
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      let active: HTMLElement | undefined;
      for (const section of story.current?.querySelectorAll<HTMLElement>("[data-beat]") ?? []) {
        if (section.getBoundingClientRect().top < innerHeight * 0.5) active = section;
      }
      const id = active?.dataset.beat ?? openingBeat.id;
      const spotlight =
        active && "rollCall" in active.dataset ? rollCallAt(progressThrough(active)) : undefined;
      setScene((was) => (was.id === id && was.spotlight === spotlight ? was : { id, spotlight }));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [story]);
  return { beat: beats.find((beat) => beat.id === scene.id) ?? openingBeat, spotlight: scene.spotlight };
}

/**
 * The roll call as a character select: scrolling walks through the cast, and a friend picked by a tap (on stage or
 * in the card) stays picked until the scroll reaches the next one. The wall turns the picked friend's colour.
 */
function useRollCall(scene: { beat: Beat; spotlight: CastId | undefined }) {
  const [chosen, setChosen] = useState<{ id: CastId; over: CastId | undefined }>();
  const scrolled = scene.spotlight;
  const spotlight = chosen && chosen.over === scrolled ? chosen.id : scrolled;
  const choose = useCallback((id: CastId) => setChosen({ id, over: scrolled }), [scrolled]);
  const beat = spotlight
    ? { ...scene.beat, id: `${scene.beat.id}-${spotlight}`, world: spotlight, word: cast[spotlight].word }
    : scene.beat;
  return { beat, spotlight, choose };
}

/** Nobody locked: a Plus visitor. One array, so the stage sees the same value every render. */
const noneLocked: readonly CastId[] = [];

const SpotlightContext = createContext<{
  lit: CastId | undefined;
  choose: (id: CastId) => void;
  plus: boolean;
}>({
  plus: false,
  lit: undefined,
  choose: () => undefined,
});

/**
 * Under the roll call's podium: the picked friend's name plate between two arrows (what they practise, and a padlock
 * if they come with Plus). The friend pitches itself in a bubble on stage, so there is no card here.
 */
export function RollCall() {
  const { lit, choose, plus } = useContext(SpotlightContext);
  const shown = cast[lit ?? "pip"];
  const comesWith = shown.tier === "free" ? "Free" : isReady(shown.id) ? "Plus" : "Coming soon";
  const step = (by: number) => {
    const next = castIds[(castIds.indexOf(shown.id) + by + castIds.length) % castIds.length];
    if (next) choose(next);
  };
  return (
    <div data-jelly-obstacle className="pointer-events-auto flex w-full justify-center">
      <NamePlate
        as="p"
        name={shown.name}
        onStep={step}
        detail={
          <>
            {shown.mode} · <span className="font-semibold">{comesWith}</span>
          </>
        }
        badge={shown.tier === "plus" && !plus && <PlusPadlock />}
      />
    </div>
  );
}

/** Shows a member something else than a visitor. The plan arrives after the page, so it starts on `free`. */
export function ForPlan({ free, plus }: { free: ReactNode; plus: ReactNode }) {
  return useContext(SpotlightContext).plus ? plus : free;
}

/** What you can do with a Plus friend who takes calls: talk to them, or see how to unlock them. */
export function FriendButton({ id }: { id: CastId }) {
  const { plus } = useContext(SpotlightContext);
  const { name } = cast[id];
  return (
    <Link
      href={plus ? `/talk/${id}` : `/plus?from=locked&friend=${id}`}
      data-world={id}
      className={`w-fit ${buttonClass({ size: "lg" })}`}
    >
      {plus ? goLabel(id) : `Unlock ${name}`}
    </Link>
  );
}

/** What the picked friend says about itself in the roll call, as a bubble that stays while it is picked. */
const pitchBubble = (id: CastId) => ({ line: { text: cast[id].pitch }, id: castIds.indexOf(id) });

/** Cycles Pip's topics while Pip leads; holds still for people who asked for less motion. */
function usePipTopic(cycling: boolean) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!cycling || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % PIP_TOPICS.length), TOPIC_EVERY_MS);
    return () => clearInterval(timer);
  }, [cycling]);
  return PIP_TOPICS[index] ?? "small talk";
}

/** The pale jelly pill at the top: the name, the story's chapters, and whether pokes answer out loud. */
type NavProps = { world: CastId; soundOn: boolean; onSound: () => void };

function StoryNav({ world, soundOn, onSound }: NavProps) {
  return (
    <nav aria-label="Page" data-world={world} className="fixed inset-x-0 top-4 z-30 flex justify-center px-4">
      <div className="jelly-surface flex items-center gap-1 py-1 pr-1 pl-5 jelly-card">
        <a href="#hello" className="mr-3 font-display text-xl font-semibold whitespace-nowrap">
          Jelly Talk
        </a>
        <a href="#talk" className={`hidden md:inline-flex ${buttonClass({ kind: "quiet", size: "sm" })}`}>
          How it works
        </a>
        <a href="#cast" className={`hidden md:inline-flex ${buttonClass({ kind: "quiet", size: "sm" })}`}>
          The cast
        </a>
        <Link href="/plus" className={`hidden md:inline-flex ${buttonClass({ kind: "quiet", size: "sm" })}`}>
          Pricing
        </Link>
        <AccountControl />
        <Button
          kind="quiet"
          size="icon"
          aria-label="Answer pokes out loud"
          aria-pressed={soundOn}
          onClick={onSound}
        >
          {soundOn ? <SoundIcon /> : <SoundOffIcon />}
        </Button>
      </div>
    </nav>
  );
}

/**
 * The dark jelly bar at the bottom, always one tap from the talk screen: Pip offers a topic; a Plus character says
 * what it practises and opens the talk screen on itself, to call them if the visitor can.
 */
function StoryBar({ lead: leadId, plus }: { lead: CastId; plus: boolean }) {
  const lead = cast[leadId];
  const free = lead.tier === "free";
  const topic = usePipTopic(free);
  const subject = free ? topic : lead.mode.toLowerCase();
  return (
    <div data-world={lead.id} className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
      <div className="jelly-surface flex w-full max-w-xl items-center gap-3 py-2 pr-2 pl-6 jelly-ink">
        <p className="min-w-0 flex-1 truncate font-display text-base font-semibold sm:text-lg">
          Practise{" "}
          <span key={subject} className="inline-block pop-in">
            {subject}
          </span>{" "}
          <span className="hidden sm:inline">with {lead.name}</span>
        </p>
        <Link href={free ? "/talk" : `/talk/${lead.id}`} data-world={lead.id} className={buttonClass()}>
          {free || (plus && isReady(lead.id)) ? (playsSoundGame(lead.id) ? "Play" : "Talk") : "Meet"}
        </Link>
      </div>
    </div>
  );
}

/**
 * The landing as a story: the sections (children, rendered on the server) scroll over one full-screen jelly stage,
 * and whichever one is in view decides who is on stage, where they stand and what colour the wall floods to.
 */
export function LandingStory({ children }: { children: ReactNode }) {
  const story = useRef<HTMLDivElement>(null);
  const { beat, spotlight, choose } = useRollCall(useActiveScene(story));
  const touch = useTouchAnswers({ character: "pip", inCall: false, sendNote: noCall });
  const plus = usePlan().plan === "plus";
  const consent = useConsent();
  // Counted at the yes, not at the load: before it nothing may be sent.
  useEffect(() => {
    if (consent === "granted") track("landing_viewed", {});
  }, [consent]);
  return (
    <div
      ref={story}
      data-story
      data-world={beat.world}
      className="relative flex-1 bg-world-wall text-world-ink transition-colors duration-slow"
    >
      <JellyStage
        beat={beat}
        spotlight={spotlight}
        locked={plus ? noneLocked : lockedIds}
        onSelect={choose}
        // A poke's answer wins; otherwise, in the roll call, the picked friend pitches itself.
        aroundStar={
          <SpeechBubble bubble={touch.bubble ?? (spotlight && pitchBubble(spotlight))} wide={!touch.bubble} />
        }
        onReaction={(reaction, who) => {
          if (who === "pip") touch.onReaction(reaction);
        }}
      />
      <StoryNav world={beat.world} soundOn={touch.soundOn} onSound={touch.toggleSound} />
      <SpotlightContext value={{ lit: spotlight, choose, plus }}>
        {/* Click-through like each chapter: only the text takes touches, so the cast behind can be poked. */}
        <main className="pointer-events-none relative z-10">{children}</main>
      </SpotlightContext>
      {/* The question borrows the bar's place, so on a phone it never covers a chapter's own button. */}
      {consent === "pending" ? (
        <ConsentBar world={beat.world} />
      ) : (
        <StoryBar lead={spotlight ?? beat.cast[0] ?? "pip"} plus={plus} />
      )}
    </div>
  );
}
