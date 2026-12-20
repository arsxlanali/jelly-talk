"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { cast, type CastId } from "@/features/characters/cast";
import { JellyBrain, type TouchReaction } from "../brain/jelly-brain";
import { useJellyTouch } from "../hooks/use-jelly-touch";
import type { Mood } from "../brain/expressions";
import type { CharacterLook } from "../look";
import { screenToBody, startFrameLoop } from "../render/frame-loop";
import { createJellyRenderer } from "../render/renderer";
import { CAMERA_Z, VIEW_HALF } from "../render/shader";
import { JellyPoster } from "./jelly-poster";

type Props = {
  character: CastId;
  mood?: Mood;
  /** In a call: the character keeps eye contact and follows the turns. */
  inCall?: boolean;
  /** The character's own voice loudness (RMS 0–1) as it plays, read every frame: mouth and rhythm. */
  voiceLevel?: () => number;
  /** The user's microphone loudness (RMS 0–1), read every frame: listening, nodding, thinking. */
  userLevel?: () => number;
  /** Called when a touch lands (poke, hit, stretch, pinch, tear), so the page can answer it. */
  onReaction?: (reaction: TouchReaction) => void;
  className?: string;
};

const ignore = () => undefined;

type Levels = { voice: () => number; user: () => number };

const silent = () => 0;

/** The page colour behind the jelly (the world tint), which the jelly refracts. */
function backdropOf(element: Element): string {
  const tint = getComputedStyle(element).getPropertyValue("--world-tint").trim();
  return /^#[0-9a-f]{6}$/i.test(tint) ? tint : "#ffffff";
}

/** Starts the brain, renderer and frame loop for one canvas; returns the cleanup. Does nothing without WebGL2. */
function mountJelly(
  canvas: HTMLCanvasElement,
  look: CharacterLook,
  brainRef: RefObject<JellyBrain | undefined>,
  levelsRef: RefObject<Levels>,
  onLive: () => void,
): () => void {
  const renderer = createJellyRenderer(canvas, [look], { backdrop: backdropOf(canvas) });
  if (!renderer) return () => undefined;
  renderer.setLens(VIEW_HALF, CAMERA_Z);
  const brain = new JellyBrain(look);
  brainRef.current = brain;
  let time = 0;

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const applyMotion = () => brain.setCalm(motion.matches);
  const follow = (event: PointerEvent) =>
    brain.setPointer(screenToBody(canvas, event.clientX, event.clientY));
  const forget = () => brain.setPointer(undefined);
  applyMotion();
  motion.addEventListener("change", applyMotion);
  window.addEventListener("pointermove", follow);
  document.documentElement.addEventListener("pointerleave", forget);

  const stop = startFrameLoop({
    canvas,
    renderer,
    frame: (dt) => {
      time += dt;
      brain.setVoiceLevel(levelsRef.current.voice());
      brain.setUserLevel(levelsRef.current.user());
      const body = { at: [0, 0, 0] as const, size: 1, from: 0, to: 0, morph: 0, pose: brain.step(dt) };
      return { bodies: [body], goo: 0, drops: [], time };
    },
    onFirstFrame: onLive,
  });
  return () => {
    stop();
    motion.removeEventListener("change", applyMotion);
    window.removeEventListener("pointermove", follow);
    document.documentElement.removeEventListener("pointerleave", forget);
    renderer.dispose();
    brainRef.current = undefined;
  };
}

/**
 * A living jelly character: 3D, breathing, blinking, turning to watch the pointer, squishy when poked (click, tap,
 * or Enter/Space), and stretchy when grabbed and pulled. Shows a still poster until the first WebGL frame, and keeps it where WebGL2 is missing.
 */
export function Jelly({
  character,
  mood = "neutral",
  inCall = false,
  voiceLevel = silent,
  userLevel = silent,
  onReaction = ignore,
  className = "",
}: Props) {
  const { look, name } = cast[character];
  const posterId = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const brainRef = useRef<JellyBrain>(undefined);
  const levelsRef = useRef<Levels>({ voice: voiceLevel, user: userLevel });
  const [live, setLive] = useState(false);

  useEffect(() => {
    levelsRef.current = { voice: voiceLevel, user: userLevel };
  }, [voiceLevel, userLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return mountJelly(canvas, look, brainRef, levelsRef, () => setLive(true));
  }, [look]);

  useEffect(() => {
    brainRef.current?.setMood(mood);
  }, [mood]);

  useEffect(() => {
    brainRef.current?.setInCall(inCall);
  }, [inCall]);

  const touch = useJellyTouch(() => {
    const [brain, canvas] = [brainRef.current, canvasRef.current];
    if (!brain || !canvas) return undefined;
    const height = canvas.getBoundingClientRect().height;
    return {
      brain,
      at: (x, y) => screenToBody(canvas, x, y),
      unitsPerPixel: height > 0 ? (2 * VIEW_HALF) / height : 0,
    };
  }, onReaction);

  return (
    <button
      type="button"
      aria-label={`Poke ${name}`}
      // touch-none: a drag on the jelly stretches it instead of scrolling the page.
      className={`relative block touch-none rounded-full ${className}`}
      {...touch}
      onClick={(event) => {
        // detail 0 means the keyboard pressed it: poke the middle of the body.
        if (event.detail !== 0) return;
        const reaction = brainRef.current?.poke({ x: look.hitArea.x, y: look.hitArea.y });
        if (reaction) onReaction(reaction);
      }}
    >
      <JellyPoster
        look={look}
        id={posterId}
        className={`absolute inset-0 size-full transition-opacity duration-base ${live ? "opacity-0" : ""}`}
      />
      {/* Bleeds past the button by STAGE_BLEED on each side, so a stretch is never cut off; only the button takes
          touches. A canvas needs its size set: insets alone leave it at its default 300 × 150. */}
      <canvas
        ref={canvasRef}
        aria-hidden
        className="pointer-events-none absolute -top-1/4 -left-1/4 size-3/2"
      />
    </button>
  );
}
