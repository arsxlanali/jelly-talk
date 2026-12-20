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

/** Steps the brain every frame with nothing drawn: the poster stays, and touches still get their answers. */
function startBrainLoop(step: (dt: number) => void): () => void {
  let frame = 0;
  let last = 0;
  const tick = (now: number) => {
    step(last === 0 ? 1 / 60 : Math.min((now - last) / 1000, 0.1));
    last = now;
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

/** Watches reduced motion and the pointer for the brain; returns the cleanup. */
function watchFor(brain: JellyBrain, canvas: HTMLCanvasElement): () => void {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const applyMotion = () => brain.setCalm(motion.matches);
  const follow = (event: PointerEvent) =>
    brain.setPointer(screenToBody(canvas, event.clientX, event.clientY));
  const forget = () => brain.setPointer(undefined);
  applyMotion();
  motion.addEventListener("change", applyMotion);
  window.addEventListener("pointermove", follow);
  document.documentElement.addEventListener("pointerleave", forget);
  return () => {
    motion.removeEventListener("change", applyMotion);
    window.removeEventListener("pointermove", follow);
    document.documentElement.removeEventListener("pointerleave", forget);
  };
}

/**
 * Starts the brain and, on a GPU, the renderer and frame loop for one canvas; returns the cleanup. Without WebGL2,
 * or with WebGL drawn on the CPU (its shader compile alone froze the page for ~9 s), the poster stays up and the
 * brain runs undrawn, so pokes, drags and pinches still get their bubble and voice.
 */
function mountJelly(
  canvas: HTMLCanvasElement,
  look: CharacterLook,
  brainRef: RefObject<JellyBrain | undefined>,
  levelsRef: RefObject<Levels>,
  onLive: () => void,
): () => void {
  const brain = new JellyBrain(look);
  brainRef.current = brain;
  const unwatch = watchFor(brain, canvas);
  const renderer = createJellyRenderer(canvas, [look], { backdrop: backdropOf(canvas), gpuOnly: true });
  renderer?.setLens(VIEW_HALF, CAMERA_Z);
  let time = 0;
  const step = (dt: number) => {
    time += dt;
    brain.setVoiceLevel(levelsRef.current.voice());
    brain.setUserLevel(levelsRef.current.user());
    return brain.step(dt);
  };
  const stop = renderer
    ? startFrameLoop({
        canvas,
        renderer,
        frame: (dt) => {
          const body = { at: [0, 0, 0] as const, size: 1, from: 0, to: 0, morph: 0, pose: step(dt) };
          return { bodies: [body], goo: 0, drops: [], time };
        },
        onFirstFrame: onLive,
      })
    : startBrainLoop(step);
  return () => {
    stop();
    unwatch();
    renderer?.dispose();
    brainRef.current = undefined;
  };
}

/**
 * A living jelly character: 3D, breathing, blinking, turning to watch the pointer, squishy when poked (click, tap,
 * or Enter/Space), and stretchy when grabbed and pulled. Shows a still poster until the first WebGL frame, and keeps
 * it without a GPU, where the character still answers every touch.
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
