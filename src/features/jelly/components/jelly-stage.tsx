"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { cast, type CastId } from "@/features/characters/cast";
import type { Mood } from "../brain/expressions";
import type { TouchReaction } from "../brain/jelly-brain";
import { useJellyTouch } from "../hooks/use-jelly-touch";
import { startFrameLoop, startStepLoop } from "../render/frame-loop";
import { createJellyRenderer } from "../render/renderer";
import { JellyPoster } from "./jelly-poster";
import { STAGE_LENS, StageDirector, type Beat, type Placement } from "../stage/director";

/** The star in a call: how it feels, and both voices' loudness (RMS 0–1), read every frame. */
export type StarVoice = {
  mood: Mood;
  inCall: boolean;
  voiceLevel: () => number;
  /** How bright the character's voice sounds (Hz): shapes its lips. */
  voiceTone: () => number;
  userLevel: () => number;
};

type Props = {
  beat: Beat;
  /** The friend picked in a character select: it takes the middle, big, and the drops orbit it. */
  spotlight?: CastId;
  /** A tap on a friend who is not in the spotlight picks it, instead of poking it. */
  onSelect?: (id: CastId) => void;
  /** The star in a call (its face and mouth follow); the friends shrink back to watch. */
  voice?: StarVoice;
  /** What rides along with the star, in a box its size: a speech bubble above its head, the call's time ring. */
  aroundStar?: ReactNode;
  /** Friends not unlocked yet: in a select they wait greyish and sad, and wake up halfway when picked. */
  locked?: readonly CastId[];
  /** Give the star a real button ("Poke Pip") for the keyboard and screen readers. */
  pokeButton?: boolean;
  /** A touch landed on one of the characters. */
  onReaction?: (reaction: TouchReaction, who: CastId) => void;
  /**
   * The stage is the page's first screen and scrolls away with it, instead of staying pinned behind the text. For
   * pages whose text is laid out under the character (paywall, result), so scrolling never slides text under it.
   */
  scrollsWithPage?: boolean;
};

const CAST_IDS: readonly CastId[] = ["pip", "sterling", "bloop", "miso"];
const noneLocked: readonly CastId[] = [];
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

/**
 * World units at the bodies' plane to pixels, and back (the stage camera looks straight at that plane). `toScreen`
 * gives pixels from the canvas's own corner, where the overlays share its origin; `toWorld` takes viewport pixels
 * (pointer events, element rects) and allows for where the canvas is, which moves once a stage scrolls with the page.
 */
function screenMapping(canvas: HTMLCanvasElement) {
  const { width, height, left, top } = canvas.getBoundingClientRect();
  const half = STAGE_LENS.halfHeight;
  const aspect = width / Math.max(height, 1);
  return {
    toScreen: (x: number, y: number) => ({
      x: (x / (half * aspect) + 1) * 0.5 * width,
      y: (1 - y / half) * 0.5 * height,
    }),
    toWorld: (clientX: number, clientY: number) => ({
      x: (((clientX - left) / width) * 2 - 1) * half * aspect,
      y: -(((clientY - top) / height) * 2 - 1) * half,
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

type Overlays = {
  star: RefObject<HTMLDivElement | null>;
  posters: RefObject<Map<CastId, HTMLElement>>;
  badges: RefObject<Map<CastId, HTMLElement>>;
};

/** Below this share of the biggest body's size a friend is at the back of the ring, and its lock badge hides. */
const BADGE_MIN_SHARE = 0.44;

/** A body's square box on screen (the poster's framing: ±1.2 body units around its middle). */
function boxOf(at: { x: number; y: number; size: number }, canvas: HTMLCanvasElement) {
  const { toScreen, pixelsPerUnit } = screenMapping(canvas);
  const middle = toScreen(at.x, at.y);
  const side = 2.4 * at.size * pixelsPerUnit;
  return { left: middle.x - side / 2, top: middle.y - side / 2, side };
}

function placeBox(element: HTMLElement, box: { left: number; top: number; side: number }) {
  element.style.transform = `translate(${box.left}px, ${box.top}px)`;
  element.style.width = element.style.height = `${box.side}px`;
}

/** Moves what rides with the bodies: the star's box and the still posters. */
function placeOverlays(director: StageDirector, canvas: HTMLCanvasElement, overlays: Overlays) {
  const placed = director.placements();
  const star = director.starPlacement();
  const box = overlays.star.current;
  if (box && star) placeBox(box, boxOf(star, canvas));
  for (const [id, poster] of overlays.posters.current) {
    const at = placed.find((p) => p.id === id);
    poster.style.opacity = at ? "1" : "0";
    if (!at) continue;
    placeBox(poster, boxOf(at, canvas));
    // Nearer bodies in front, as on the ring.
    poster.style.zIndex = String(Math.round(100 + at.z * 10));
  }
  placeBadges(placed, canvas, overlays.badges.current);
}

/** Each locked friend's padlock at its shoulder, hidden while it is at the back of the ring behind the pick. */
function placeBadges(
  placed: readonly Placement[],
  canvas: HTMLCanvasElement,
  badges: Map<CastId, HTMLElement>,
) {
  const { toScreen } = screenMapping(canvas);
  const biggest = Math.max(...placed.map((p) => p.size), 1e-3);
  for (const [id, badge] of badges) {
    const at = placed.find((p) => p.id === id);
    const shown = at !== undefined && at.size / biggest > BADGE_MIN_SHARE;
    badge.style.opacity = shown ? "1" : "0";
    // Above every poster (their order runs from about 60 to 100).
    badge.style.zIndex = "200";
    if (!at) continue;
    const shoulder = toScreen(at.x + at.size * 0.6, at.y + at.size * 0.62);
    badge.style.transform = `translate(${shoulder.x}px, ${shoulder.y}px) translate(-50%, -50%)`;
  }
}

/** The screen size, reduced motion and the pointer, fed to the director; returns the cleanup. */
function watchStage(canvas: HTMLCanvasElement, director: StageDirector): () => void {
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
  return () => {
    window.removeEventListener("resize", fit);
    motion.removeEventListener("change", applyMotion);
    window.removeEventListener("pointermove", follow);
  };
}

type Mount = {
  canvas: HTMLCanvasElement;
  director: StageDirector;
  overlays: Overlays;
  voice: RefObject<StarVoice | undefined>;
  onLive: () => void;
  onStill: () => void;
};

/**
 * Runs the stage: on a GPU it draws every frame; without one (or once drawing gives up) it keeps stepping the scene
 * undrawn, so the posters stand where the bodies would and every touch still gets its answer. Returns the cleanup.
 */
function mountStage({ canvas, director, overlays, voice, onLive, onStill }: Mount): () => void {
  const looks = director.lookOrder.map((id) => cast[id].look);
  const walls = wallColours();
  const renderer = createJellyRenderer(canvas, looks, { backdrop: walls.pip, wall: true, gpuOnly: true });
  renderer?.setLens(STAGE_LENS.halfHeight, STAGE_LENS.camera);
  const unwatch = watchStage(canvas, director);
  const frame = (dt: number) => {
    const obstacles = readObstacles(canvas);
    director.setObstacles(obstacles.rects);
    const star = director.starPlacement();
    if (star && voice.current) {
      director.brainOf(star.id).setVoiceLevel(voice.current.voiceLevel());
      director.brainOf(star.id).setVoiceTone(voice.current.voiceTone());
      director.brainOf(star.id).setUserLevel(voice.current.userLevel());
    }
    const scene = director.step(dt);
    feelPresses(obstacles.elements, director.pressOn());
    placeOverlays(director, canvas, overlays);
    return scene;
  };
  let stop: () => void = () => undefined;
  const still = () => {
    stop();
    onStill();
    stop = startStepLoop(frame);
  };
  if (renderer) {
    stop = startFrameLoop({
      canvas,
      renderer,
      maxPixels: MAX_PIXELS,
      frame,
      onFirstFrame: onLive,
      onGiveUp: still,
    });
  } else still();
  return () => {
    stop();
    unwatch();
    renderer?.dispose();
  };
}

const register = (map: RefObject<Map<CastId, HTMLElement>>, id: CastId) => (element: HTMLElement | null) => {
  if (element) map.current.set(id, element);
  else map.current.delete(id);
};

type OverlayProps = Overlays & {
  still: boolean;
  locked: readonly CastId[];
  /** Where the layer sits: pinned to the screen, or one clipped screen at the top of the page. */
  layer: string;
  children: ReactNode;
};

/**
 * What rides along with the bodies, moved every frame by `placeOverlays`: the star's box (its bubble, ring and poke
 * button: `children`), and without a GPU the still posters standing in for the bodies.
 */
function StageOverlays({ star, posters, badges, still, locked, layer, children }: OverlayProps) {
  return (
    <div className={`pointer-events-none ${layer} top-0 left-0 z-20`}>
      {still &&
        CAST_IDS.map((id) => (
          <div key={id} ref={register(posters, id)} className="absolute top-0 left-0 opacity-0">
            <JellyPoster id={`still-${id}`} look={cast[id].look} className="size-full" />
          </div>
        ))}
      {locked.map((id) => (
        <span
          key={id}
          ref={register(badges, id)}
          aria-hidden
          data-world={id}
          className="absolute top-0 left-0 grid size-9 place-items-center rounded-full border-2 border-white bg-world-ink text-world-card opacity-0 shadow-raised transition-opacity duration-base"
        >
          <LockGlyph />
        </span>
      ))}
      {/* Above the padlocks (z 200, set per frame): the star's bubble must never sit under a badge. */}
      <div ref={star} className="absolute top-0 left-0 z-300">
        {children}
      </div>
    </div>
  );
}

/** A padlock: this friend comes with Plus. */
export function LockGlyph({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <rect x="3" y="7" width="10" height="7" rx="2" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" strokeLinecap="round" />
    </svg>
  );
}

/** The padlock as a round ink badge beside a friend's name, with words for screen readers. */
export function PlusPadlock() {
  return (
    <span className="grid size-8 place-items-center rounded-full bg-world-ink text-world-card">
      <LockGlyph />
      <span className="sr-only">Locked: comes with Plus</span>
    </span>
  );
}

/** The star's call state and mood go to the director; the friends off the spotlight are never in a call. */
function useStarVoice(
  director: RefObject<StageDirector | undefined>,
  star: CastId,
  voice: StarVoice | undefined,
) {
  const voiceRef = useRef(voice);
  const mood = voice?.mood ?? "neutral";
  const inCall = voice?.inCall ?? false;
  useEffect(() => {
    voiceRef.current = voice;
  }, [voice]);
  useEffect(() => {
    const brains = director.current;
    if (!brains || !voiceRef.current) return;
    for (const id of CAST_IDS) brains.brainOf(id).setInCall(id === star && inCall);
    brains.setStarMood(mood);
    brains.setFocus(inCall);
  }, [director, star, mood, inCall]);
  return voiceRef;
}

type StageRefs = {
  canvas: RefObject<HTMLCanvasElement | null>;
  director: RefObject<StageDirector | undefined>;
};

/** Mounts the director and renderer once, on the canvas; returns what the canvas shows: starting, live or still. */
function useMountedStage(
  refs: StageRefs,
  beat: Beat,
  overlays: Overlays,
  voice: RefObject<StarVoice | undefined>,
) {
  const [state, setState] = useState<"starting" | "live" | "still">("starting");
  const beatRef = useRef(beat);
  const { canvas: canvasRef, director: directorRef } = refs;
  const { star, posters, badges } = overlays;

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
    const stop = mountStage({
      canvas,
      director,
      overlays: { star, posters, badges },
      voice,
      onLive: () => setState("live"),
      onStill: () => setState("still"),
    });
    return () => {
      stop();
      directorRef.current = undefined;
    };
  }, [canvasRef, directorRef, star, posters, badges, voice]);

  useEffect(() => {
    beatRef.current = beat;
    directorRef.current?.setBeat(beat);
  }, [beat, directorRef]);
  return state;
}

type TouchOptions = Pick<Props, "spotlight" | "onSelect" | "onReaction"> & { star: CastId };

/** Touches on the bodies: a friend off the spotlight is picked, anyone else is poked, dragged and pinched. */
function useStageTouch(refs: StageRefs, { star, spotlight, onSelect, onReaction }: TouchOptions) {
  const touched = useRef<CastId>("pip");
  const { canvas: canvasRef, director: directorRef } = refs;
  const find = useCallback(
    (clientX: number, clientY: number) => {
      const [director, canvas] = [directorRef.current, canvasRef.current];
      if (!director || !canvas) return undefined;
      const { toWorld, pixelsPerUnit } = screenMapping(canvas);
      const hit = director.touchAt(toWorld(clientX, clientY));
      if (!hit) return undefined;
      if (onSelect && spotlight && hit.id !== spotlight) {
        onSelect(hit.id);
        return undefined;
      }
      touched.current = hit.id;
      return {
        brain: hit.brain,
        at: (x: number, y: number) => director.localOf(hit.id, toWorld(x, y)) ?? hit.local,
        unitsPerPixel: 1 / (pixelsPerUnit * hit.size),
      };
    },
    [canvasRef, directorRef, onSelect, spotlight],
  );
  const touch = useJellyTouch(find, (reaction) => onReaction?.(reaction, touched.current));
  /** The keyboard's poke: the middle of the star's body. */
  const pokeStar = () => {
    const { x, y } = cast[star].look.hitArea;
    const reaction = directorRef.current?.brainOf(star).poke({ x, y });
    if (reaction) onReaction?.(reaction, star);
  };
  return { touch, pokeStar };
}

/**
 * Shows what a pointer can do before it presses: over a friend it could pick, a pointing hand and a little hop; over
 * a body it can poke, a grabbing hand.
 */
function useHoverHint(refs: StageRefs, spotlight: CastId | undefined, onSelect: Props["onSelect"]) {
  const { canvas: canvasRef, director: directorRef } = refs;
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let hovered: CastId | undefined;
    const move = (event: PointerEvent) => {
      const director = directorRef.current;
      if (!director) return;
      const hit = director.touchAt(screenMapping(canvas).toWorld(event.clientX, event.clientY))?.id;
      const pickable =
        hit !== undefined && onSelect !== undefined && spotlight !== undefined && hit !== spotlight;
      canvas.style.cursor = pickable ? "pointer" : hit ? "grab" : "";
      if (pickable && hit !== hovered) director.brainOf(hit).pop(0.35);
      hovered = pickable ? hit : undefined;
    };
    const leave = () => {
      canvas.style.cursor = "";
      hovered = undefined;
    };
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerleave", leave);
    return () => {
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", leave);
    };
  }, [canvasRef, directorRef, spotlight, onSelect]);
}

/**
 * One full-screen jelly scene behind the page. The cast travels, changes into each other, splits and melts back as
 * the story scrolls by (`beat`), in front of a wall whose colour floods in from behind them; with a `spotlight` it is
 * a character select. Every character can be poked, dragged and pinched. Vertical drags on the wall still scroll.
 */
export function JellyStage(props: Props) {
  const {
    beat,
    spotlight,
    voice,
    aroundStar,
    pokeButton = false,
    locked = noneLocked,
    scrollsWithPage,
  } = props;
  // Pinned to the screen, or the page's first screen: one small-viewport height (the URL bar can't resize it), and
  // clipped, because unlike a fixed layer an absolute one widens the page with every body moved past its edge.
  const canvasLayer = scrollsWithPage ? "absolute h-svh w-full" : "fixed size-full";
  const overlayLayer = scrollsWithPage ? "absolute h-svh w-full overflow-clip" : "fixed";
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const directorRef = useRef<StageDirector>(undefined);
  const overlays = {
    star: useRef<HTMLDivElement>(null),
    posters: useRef(new Map<CastId, HTMLElement>()),
    badges: useRef(new Map<CastId, HTMLElement>()),
  };
  const refs = { canvas: canvasRef, director: directorRef };
  const star = spotlight ?? beat.cast[0] ?? "pip";
  const voiceRef = useStarVoice(directorRef, star, voice);
  const state = useMountedStage(refs, beat, overlays, voiceRef);
  const { touch, pokeStar } = useStageTouch(refs, { ...props, star });
  useHoverHint(refs, spotlight, props.onSelect);

  useEffect(() => {
    directorRef.current?.setSpotlight(spotlight);
  }, [spotlight]);

  useEffect(() => {
    directorRef.current?.setLocked(locked);
  }, [locked]);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden
        // starting until mounted (the page is hydrated), then live (WebGL) or still (posters).
        data-stage={state}
        // pan-y: a vertical drag on the wall still scrolls; taps, sideways drags and pinches reach the jelly.
        className={`${canvasLayer} top-0 left-0 touch-pan-y transition-opacity duration-slow ease-standard ${state === "live" ? "" : "opacity-0"}`}
        {...touch}
      />
      <StageOverlays
        {...overlays}
        still={state === "still"}
        locked={spotlight === undefined ? noneLocked : locked}
        layer={overlayLayer}
      >
        {aroundStar}
        {pokeButton && (
          <button
            type="button"
            aria-label={`Poke ${cast[star].name}`}
            // touch-none: a drag on the jelly stretches it instead of scrolling the page.
            className="pointer-events-auto absolute inset-1/5 cursor-grab touch-none rounded-full"
            {...touch}
            onClick={(event) => {
              // detail 0 means the keyboard pressed it: poke the middle of the body.
              if (event.detail === 0) pokeStar();
            }}
          />
        )}
      </StageOverlays>
    </>
  );
}
