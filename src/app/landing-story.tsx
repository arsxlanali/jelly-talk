"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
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

/**
 * The beat on stage: the last section whose top has scrolled above the middle of the screen. Read once a frame at
 * most, from the sections' `data-beat`, so the story's order lives in the markup.
 */
function useActiveBeat(story: RefObject<HTMLElement | null>): Beat {
  const [id, setId] = useState(openingBeat.id);
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      let active: string | undefined;
      for (const section of story.current?.querySelectorAll<HTMLElement>("[data-beat]") ?? []) {
        if (section.getBoundingClientRect().top < innerHeight * 0.5) active = section.dataset.beat;
      }
      setId(active ?? openingBeat.id);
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
  return beats.find((beat) => beat.id === id) ?? openingBeat;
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
  const beat = useActiveBeat(story);
  const touch = useTouchAnswers({ character: "pip", inCall: false, sendNote: noCall });
  return (
    <div
      ref={story}
      data-world={beat.world}
      className="relative flex-1 bg-world-wall text-world-ink transition-colors duration-slow"
    >
      <JellyStage
        beat={beat}
        bubble={<SpeechBubble bubble={touch.bubble} />}
        onReaction={(reaction, who) => {
          if (who === "pip") touch.onReaction(reaction);
        }}
      />
      <StoryNav world={beat.world} soundOn={touch.soundOn} onSound={touch.toggleSound} />
      <main className="relative z-10">{children}</main>
      <StoryBar beat={beat} />
    </div>
  );
}
