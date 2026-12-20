"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { cast, type CastId } from "@/features/characters/cast";
import type { TouchReaction } from "../brain/jelly-brain";
import { useJellyTouch } from "../hooks/use-jelly-touch";
import { startFrameLoop } from "../render/frame-loop";
import { createJellyRenderer } from "../render/renderer";
import { JellyPoster } from "./jelly-poster";
import { STAGE_LENS, StageDirector, type Beat } from "../stage/director";

type Props = {
  beat: Beat;
  /** What the lead says right now, shown above its head (a speech bubble). */
  bubble?: ReactNode;
  /** The friend stepping forward in a roll call. */
  spotlight?: CastId;
  /** A touch landed on one of the characters. */
  onReaction?: (reaction: TouchReaction, who: CastId) => void;
};

const CAST_IDS: readonly CastId[] = ["pip", "sterling", "bloop", "miso"];
/** Breakpoint for the wide layout, the same as Tailwind's `md`. */
const WIDE = 768;
/** Enough pixels to look sharp on a laptop, few enough that a 4K screen keeps its frame rate. */
const MAX_PIXELS = 1_600_000;

/** Each world's wall colour, read from the design tokens (globals.css) so it is never copied into code. */
function wallColours(): Record<CastId, string> {
  const probe = document.createElement("div");
  document.body.append(probe);
  const read = (id: CastId) => {
    probe.dataset.world = id;
    return getComputedStyle(probe).getPropertyValue("--world-wall").trim();
  };
  const walls = { pip: read("pip"), sterling: read("sterling"), bloop: read("bloop"), miso: read("miso") };
  probe.remove();
  return walls;
}

/** World units at the bodies' plane to screen pixels, and back (the stage camera looks straight at that plane). */
function screenMapping(canvas: HTMLCanvasElement) {
  const { width, height } = canvas.getBoundingClientRect();
  const half = STAGE_LENS.halfHeight;
  const aspect = width / Math.max(height, 1);
  return {
    toScreen: (x: number, y: number) => ({
      x: (x / (half * aspect) + 1) * 0.5 * width,
      y: (1 - y / half) * 0.5 * height,
    }),
    toWorld: (clientX: number, clientY: number) => ({
      x: ((clientX / width) * 2 - 1) * half * aspect,
      y: -((clientY / height) * 2 - 1) * half,
    }),
    pixelsPerUnit: height / (2 * half),
  };
}

/**
 * The page's text that the cast bumps into: every `[data-jelly-obstacle]` on screen, as a box in world units. Read
 * every frame (they scroll); rects of a few elements are cheap while layout is clean.
 */
function readObstacles(canvas: HTMLCanvasElement) {
  const { toWorld } = screenMapping(canvas);
  const elements = [...document.querySelectorAll<HTMLElement>("[data-jelly-obstacle]")].filter((element) => {
    const rect = element.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < innerHeight;
  });
  const rects = elements.map((element) => {
    const rect = element.getBoundingClientRect();
    const corner = toWorld(rect.left, rect.bottom);
    const far = toWorld(rect.right, rect.top);
    return { left: corner.x, bottom: corner.y, right: far.x, top: far.y };
  });
  return { elements, rects };
}

/** Lets each box give a little where it presses into a body (`--press`, 0–1, read by the `jelly-press` utility). */
function feelPresses(elements: readonly HTMLElement[], presses: readonly number[]) {
  elements.forEach((element, i) => element.style.setProperty("--press", (presses[i] ?? 0).toFixed(3)));
}

type Overlays = { bubble: RefObject<HTMLDivElement | null>; chips: RefObject<Map<CastId, HTMLElement>> };

/** Moves the name chips under each character in a row, and the bubble above the lead's head. */
function placeOverlays(director: StageDirector, canvas: HTMLCanvasElement, overlays: Overlays) {
  const { toScreen } = screenMapping(canvas);
  const placed = director.placements();
  const lead = placed[0];
  const bubble = overlays.bubble.current;
  if (bubble && lead) {
    const head = toScreen(lead.x, lead.y + lead.size * 1.05);
    bubble.style.transform = `translate(${head.x}px, ${head.y}px)`;
  }
  for (const [id, chip] of overlays.chips.current) {
    const at = placed.length > 1 ? placed.find((p) => p.id === id) : undefined;
    chip.style.opacity = at ? "1" : "0";
    if (at) {
      const foot = toScreen(at.x, at.y - at.size * 1.05);
      chip.style.transform = `translate(${foot.x}px, ${foot.y}px) translate(-50%, 0)`;
    }
  }
}

function mountStage(
  canvas: HTMLCanvasElement,
  director: StageDirector,
  overlays: Overlays,
  onLive: () => void,
  onFail: () => void,
): () => void {
  const looks = director.lookOrder.map((id) => cast[id].look);
  const walls = wallColours();
  const renderer = createJellyRenderer(canvas, looks, { backdrop: walls.pip, wall: true, gpuOnly: true });
  if (!renderer) {
    onFail();
    return () => undefined;
  }
  renderer.setLens(STAGE_LENS.halfHeight, STAGE_LENS.camera);
  const fit = () =>
    director.setViewport(canvas.clientWidth / Math.max(canvas.clientHeight, 1), innerWidth >= WIDE);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const applyMotion = () => director.setCalm(motion.matches);
  const follow = (event: PointerEvent) =>
    director.setPointer(screenMapping(canvas).toWorld(event.clientX, event.clientY));
  fit();
  applyMotion();
  window.addEventListener("resize", fit);
  motion.addEventListener("change", applyMotion);
  window.addEventListener("pointermove", follow);
  const stop = startFrameLoop({
    canvas,
    renderer,
    maxPixels: MAX_PIXELS,
    frame: (dt) => {
      const obstacles = readObstacles(canvas);
      director.setObstacles(obstacles.rects);
      const frame = director.step(dt);
      feelPresses(obstacles.elements, director.pressOn());
      placeOverlays(director, canvas, overlays);
      return frame;
    },
    onFirstFrame: onLive,
    onGiveUp: onFail,
  });
  return () => {
    stop();
    window.removeEventListener("resize", fit);
    motion.removeEventListener("change", applyMotion);
    window.removeEventListener("pointermove", follow);
    renderer.dispose();
  };
}

type OverlayProps = {
  bubbleRef: RefObject<HTMLDivElement | null>;
  chips: Overlays["chips"];
  bubble: ReactNode;
};

/** What rides along with the bodies, moved every frame by `placeOverlays`: the lead's bubble and the name chips. */
function StageOverlays({ bubbleRef, chips, bubble }: OverlayProps) {
  return (
    <div className="pointer-events-none fixed top-0 left-0 z-20">
      <div ref={bubbleRef} className="absolute -top-20 -left-36 h-0 w-72">
        {bubble}
      </div>
      {CAST_IDS.map((id) => (
        <p
          key={id}
          ref={(element) => {
            if (element) chips.current.set(id, element);
            else chips.current.delete(id);
          }}
          aria-hidden
          data-world={id}
          className="absolute top-0 left-0 rounded-full bg-world-ink px-3 py-1 font-display text-sm font-semibold whitespace-nowrap text-world-card opacity-0 transition-opacity duration-base"
        >
          {cast[id].name}
        </p>
      ))}
    </div>
  );
}

/**
 * The landing's stage: one full-screen jelly scene behind the page. The cast travels, changes into each other,
 * splits and melts back as the story scrolls by (`beat`), in front of a wall whose colour floods in from behind
 * them. Every character can be poked, dragged and pinched. Vertical drags on the empty wall still scroll the page.
 */
export function JellyStage({ beat, bubble, spotlight, onReaction }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const directorRef = useRef<StageDirector>(undefined);
  const beatRef = useRef(beat);
  const touched = useRef<CastId>("pip");
  const bubbleRef = useRef<HTMLDivElement>(null);
  const chips = useRef(new Map<CastId, HTMLElement>());
  const [state, setState] = useState<"starting" | "live" | "still">("starting");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const looks = {
      pip: cast.pip.look,
      sterling: cast.sterling.look,
      bloop: cast.bloop.look,
      miso: cast.miso.look,
    };
    const director = new StageDirector(looks, wallColours());
    directorRef.current = director;
    director.setBeat(beatRef.current);
    const stop = mountStage(
      canvas,
      director,
      { bubble: bubbleRef, chips },
      () => setState("live"),
      () => setState("still"),
    );
    return () => {
      stop();
      directorRef.current = undefined;
    };
  }, []);

  useEffect(() => {
    directorRef.current?.setSpotlight(spotlight);
  }, [spotlight]);

  useEffect(() => {
    beatRef.current = beat;
    directorRef.current?.setBeat(beat);
  }, [beat]);

  const find = useCallback((clientX: number, clientY: number) => {
    const [director, canvas] = [directorRef.current, canvasRef.current];
    if (!director || !canvas) return undefined;
    const { toWorld, pixelsPerUnit } = screenMapping(canvas);
    const hit = director.touchAt(toWorld(clientX, clientY));
    if (!hit) return undefined;
    touched.current = hit.id;
    return {
      brain: hit.brain,
      at: (x: number, y: number) => director.localOf(hit.id, toWorld(x, y)) ?? hit.local,
      unitsPerPixel: 1 / (pixelsPerUnit * hit.size),
    };
  }, []);
  const touch = useJellyTouch(find, (reaction) => onReaction?.(reaction, touched.current));

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden
        // starting until mounted (the page is hydrated), then live (WebGL) or still (posters).
        data-stage={state}
        // pan-y: a vertical drag on the wall still scrolls; taps, sideways drags and pinches reach the jelly.
        className={`fixed top-0 left-0 size-full touch-pan-y transition-opacity duration-slow ease-standard ${state === "live" ? "" : "opacity-0"}`}
        {...touch}
      />
      {state === "still" && <StillStage beat={beat} />}
      <StageOverlays bubbleRef={bubbleRef} chips={chips} bubble={bubble} />
    </>
  );
}

/**
 * Without WebGL2: the cast as still drawings, standing where the beat puts them (opposite the text on wide screens,
 * above it on a phone). The wall's colour comes from the page behind.
 */
function StillStage({ beat }: { beat: Beat }) {
  const side =
    beat.wide.x < 0 ? "md:justify-start" : beat.wide.x > 0 ? "md:justify-end" : "md:justify-center";
  return (
    <div
      aria-hidden
      className={`pointer-events-none fixed inset-0 flex items-start justify-center pt-24 md:items-center md:px-16 md:pt-0 ${side}`}
    >
      <div className="flex flex-wrap justify-center">
        {beat.cast.map((id) => (
          <JellyPoster
            key={id}
            id={`still-${id}`}
            look={cast[id].look}
            className={beat.cast.length > 1 ? "size-36 md:size-48" : "size-56 md:size-96"}
          />
        ))}
      </div>
    </div>
  );
}
