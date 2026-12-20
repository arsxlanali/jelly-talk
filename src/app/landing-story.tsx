"use client";

import Link from "next/link";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { cast, type CastId } from "@/features/characters/cast";
import { JellyStage } from "@/features/jelly/components/jelly-stage";
import { SpeechBubble } from "@/features/jelly/components/speech-bubble";
import { useTouchAnswers } from "@/features/jelly/hooks/use-touch-answers";
import type { Beat } from "@/features/jelly/stage/director";
import { SoundIcon, SoundOffIcon } from "@/features/voice/components/icons";
import { beats, openingBeat } from "./landing-beats";

/** What Pip's bar offers to talk about, one after another. */
const PIP_TOPICS = ["small talk", "your weekend", "ordering coffee", "a bad day"];
const TOPIC_EVERY_MS = 2600;

const noCall = () => undefined;

/** The roll call's order: Pip first, then the friends Plus brings. */
const ROLL_CALL: readonly CastId[] = ["pip", "sterling", "bloop", "miso"];
/** The share of the roll call chapter spent letting the row form before the first friend steps forward. */
const ROW_FORMS = 0.1;

/** Which friend the roll call has reached, from how far through its chapter the reader has scrolled (0–1). */
function rollCallAt(progress: number): CastId | undefined {
  if (progress < ROW_FORMS) return undefined;
  const step = Math.floor(((progress - ROW_FORMS) / (1 - ROW_FORMS)) * ROLL_CALL.length);
  return ROLL_CALL[Math.min(ROLL_CALL.length - 1, step)];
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

const SpotlightContext = createContext<CastId | undefined>(undefined);

/**
 * The roll call's card: the four of them with what each practises. As the chapter scrolls, the friend stepping
 * forward on stage lights up here in its own colour.
 */
export function RollCall() {
  const lit = useContext(SpotlightContext);
  return (
    <ol
      data-jelly-obstacle
      aria-label="The cast"
      className="jelly-surface flex jelly-press flex-col gap-1 p-3 jelly-card jelly-panel"
    >
      {ROLL_CALL.map((id) => {
        const character = cast[id];
        const on = id === lit;
        return (
          <li
            key={id}
            data-world={id}
            aria-current={on ? "true" : undefined}
            className={`flex items-baseline gap-3 rounded-sm px-3 py-1 transition-colors duration-base md:py-2 ${on ? "bg-world-fill text-world-on-fill" : ""}`}
          >
            <span className="w-20 font-display text-lg font-semibold md:w-24 md:text-xl">
              {character.name}
            </span>
            <span className="flex-1 md:text-lg">{character.mode}</span>
            <span className="text-sm font-semibold">{character.tier === "free" ? "Free" : "Plus"}</span>
          </li>
        );
      })}
    </ol>
  );
}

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
        <a href="#hello" className="mr-3 font-display text-xl font-semibold">
          Jelly Talk
        </a>
        <a
          href="#talk"
          className="hidden squish rounded-full px-3 py-2 font-semibold hover:bg-world-soft md:block"
        >
          How it works
        </a>
        <a
          href="#cast"
          className="hidden squish rounded-full px-3 py-2 font-semibold hover:bg-world-soft md:block"
        >
          The cast
        </a>
        <a href="#start" className="squish rounded-full px-3 py-2 font-semibold hover:bg-world-soft">
          Plus
        </a>
        <button
          type="button"
          aria-label="Answer pokes out loud"
          aria-pressed={soundOn}
          onClick={onSound}
          className="grid size-11 squish place-items-center rounded-full hover:bg-world-soft"
        >
          {soundOn ? <SoundIcon /> : <SoundOffIcon />}
        </button>
      </div>
    </nav>
  );
}

/**
 * The dark jelly bar at the bottom, always one tap from a call: Pip offers a topic; a Plus character says what it
 * practises and points to the prices.
 */
function StoryBar({ beat }: { beat: Beat }) {
  const lead = cast[beat.cast[0] ?? "pip"];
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
        <Link
          href={free ? "/talk/pip" : "#start"}
          data-world={lead.id}
          className="jelly-surface inline-flex min-h-12 shrink-0 jelly items-center px-6 font-display text-lg font-semibold"
        >
          {free ? "Talk" : "See Plus"}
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
  const { beat, spotlight } = useActiveScene(story);
  const touch = useTouchAnswers({ character: "pip", inCall: false, sendNote: noCall });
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
        bubble={<SpeechBubble bubble={touch.bubble} />}
        onReaction={(reaction, who) => {
          if (who === "pip") touch.onReaction(reaction);
        }}
      />
      <StoryNav world={beat.world} soundOn={touch.soundOn} onSound={touch.toggleSound} />
      <SpotlightContext value={spotlight}>
        <main className="relative z-10">{children}</main>
      </SpotlightContext>
      <StoryBar beat={beat} />
    </div>
  );
}
