"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { cast, type CharacterId } from "@/features/characters/cast";
import { JellyBrain } from "../brain/jelly-brain";
import type { Mood } from "../brain/expressions";
import type { CharacterLook } from "../look";
import { screenToBody, startFrameLoop } from "../render/frame-loop";
import { createJellyRenderer } from "../render/renderer";
import { JellyPoster } from "./jelly-poster";

type Props = {
  character: CharacterId;
  mood?: Mood;
  /** The character's own voice loudness (0–1), read every frame; opens the mouth while it talks. */
  voiceLevel?: () => number;
  className?: string;
};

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
  voiceRef: RefObject<() => number>,
  onLive: () => void,
): () => void {
  const renderer = createJellyRenderer(canvas, look, backdropOf(canvas));
  if (!renderer) return () => undefined;
  const brain = new JellyBrain(look);
  brainRef.current = brain;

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
    brain,
    voiceLevel: () => voiceRef.current(),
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
export function Jelly({ character, mood = "neutral", voiceLevel = silent, className = "" }: Props) {
  const { look, name } = cast[character];
  const posterId = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const brainRef = useRef<JellyBrain>(undefined);
  const voiceRef = useRef(voiceLevel);
  const [live, setLive] = useState(false);

  useEffect(() => {
    voiceRef.current = voiceLevel;
  }, [voiceLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return mountJelly(canvas, look, brainRef, voiceRef, () => setLive(true));
  }, [look]);

  useEffect(() => {
    brainRef.current?.setMood(mood);
  }, [mood]);

  const pointAt = (event: { clientX: number; clientY: number }) => {
    const canvas = canvasRef.current;
    return canvas ? screenToBody(canvas, event.clientX, event.clientY) : undefined;
  };

  return (
    <button
      type="button"
      aria-label={`Poke ${name}`}
      // touch-none: a drag on the jelly stretches it instead of scrolling the page.
      className={`relative block touch-none rounded-full ${className}`}
      onPointerDown={(event) => {
        const point = pointAt(event);
        const brain = brainRef.current;
        if (!point || !brain) return;
        brain.poke(point);
        // Hold on to the pointer so the stretch keeps following it outside the button.
        if (brain.grab(point)) event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const point = pointAt(event);
        if (point) brainRef.current?.pull(point);
      }}
      onPointerUp={() => brainRef.current?.release()}
      onPointerCancel={() => brainRef.current?.release()}
      onClick={(event) => {
        // detail 0 means the keyboard pressed it: poke the middle of the body.
        if (event.detail === 0) brainRef.current?.poke({ x: look.hitArea.x, y: look.hitArea.y });
      }}
    >
      <JellyPoster
        look={look}
        id={posterId}
        className={`absolute inset-0 size-full transition-opacity duration-base ${live ? "opacity-0" : ""}`}
      />
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />
    </button>
  );
}
