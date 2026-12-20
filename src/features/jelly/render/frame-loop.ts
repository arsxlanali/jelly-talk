import type { JellyRenderer, SceneFrame } from "./renderer";
import { VIEW_HALF } from "./shader";

/** Device pixels per CSS pixel: capped, and lowered when frames run slow (the shader's cost is per pixel). */
const MAX_SCALE = 1.5;
const MIN_SCALE = 0.35;
const SLOW_FRAME = 1 / 40;
/** Frames this slow, several in a row, are not a hiccup: go straight to the lowest resolution. */
const CRAWLING_FRAME = 0.1;
const CRAWLING_FRAMES = 3;
/**
 * Still this slow at the lowest resolution (no GPU, software rendering): the animation costs the page its
 * responsiveness, so it stops and the caller shows something still instead.
 */
const HOPELESS_FRAME = 1 / 12;
const HOPELESS_FRAMES = 8;

/** A point on screen in the character's body units (the shader's camera: y up, ±VIEW_HALF vertically). */
export function screenToBody(canvas: HTMLCanvasElement, clientX: number, clientY: number) {
  const rect = canvas.getBoundingClientRect();
  const x = (((clientX - rect.left) / rect.width) * 2 - 1) * (rect.width / rect.height);
  const y = -(((clientY - rect.top) / rect.height) * 2 - 1);
  return { x: x * VIEW_HALF, y: y * VIEW_HALF };
}

type Loop = {
  canvas: HTMLCanvasElement;
  renderer: JellyRenderer;
  /** Advances whatever drives the scene by `dt` seconds and returns what to draw. */
  frame: (dt: number) => SceneFrame;
  onFirstFrame: () => void;
  /** The loop has stopped for good: frames stayed hopelessly slow at the lowest resolution, or the shader failed. */
  onGiveUp?: () => void;
  /** Caps the drawing buffer, in device pixels: a full-screen stage on a big display would otherwise crawl. */
  maxPixels?: number;
};

/** Runs the brain and renderer every frame while the canvas is on screen and the tab visible. Returns `stop`. */
export function startFrameLoop(loop: Loop): () => void {
  const { canvas, renderer, frame: next, onFirstFrame, onGiveUp, maxPixels = Infinity } = loop;
  let frame = 0;
  let last = 0;
  let averageDt = 1 / 60;
  let scale = Math.min(window.devicePixelRatio || 1, MAX_SCALE);
  let onScreen = true;
  let drawn = false;
  let hopeless = 0;
  let gaveUp = false;
  let crawling = 0;

  const resize = () => {
    const { width, height } = canvas.getBoundingClientRect();
    const fit = Math.min(scale, Math.sqrt(maxPixels / Math.max(width * height, 1)));
    renderer.resize(Math.max(1, Math.round(width * fit)), Math.max(1, Math.round(height * fit)));
  };

  /** Returns false once it has given up. */
  const adapt = (dt: number): boolean => {
    hopeless = scale <= MIN_SCALE && dt > HOPELESS_FRAME ? hopeless + 1 : 0;
    if ((onGiveUp && hopeless >= HOPELESS_FRAMES) || renderer.failed()) {
      gaveUp = true;
      onGiveUp?.();
      return false;
    }
    crawling = dt > CRAWLING_FRAME ? crawling + 1 : 0;
    if (crawling >= CRAWLING_FRAMES && scale > MIN_SCALE) {
      scale = MIN_SCALE;
      resize();
      return true;
    }
    averageDt = averageDt * 0.95 + dt * 0.05;
    if (averageDt > SLOW_FRAME && scale > MIN_SCALE) {
      scale = Math.max(MIN_SCALE, scale * 0.8);
      averageDt = 1 / 60;
      resize();
    }
    return true;
  };

  const tick = (now: number) => {
    const dt = last === 0 ? 1 / 60 : (now - last) / 1000;
    last = now;
    // Adapt first: a new resolution resizes the canvas, which clears it, so it must come before this frame's draw
    // or the frame shown is black.
    if (!adapt(dt)) return;
    // Nothing is drawn while the shader compiles; the poster stays up until the first real frame.
    if (renderer.draw(next(dt)) && !drawn) {
      drawn = true;
      onFirstFrame();
    }
    frame = requestAnimationFrame(tick);
  };

  const run = () => {
    cancelAnimationFrame(frame);
    if (onScreen && !document.hidden && !gaveUp) {
      last = 0;
      frame = requestAnimationFrame(tick);
    }
  };

  const resizer = new ResizeObserver(resize);
  const watcher = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
    run();
  });
  resizer.observe(canvas);
  watcher.observe(canvas);
  document.addEventListener("visibilitychange", run);
  resize();
  run();

  return () => {
    cancelAnimationFrame(frame);
    resizer.disconnect();
    watcher.disconnect();
    document.removeEventListener("visibilitychange", run);
  };
}

/**
 * Steps a scene every frame with nothing drawn (no GPU, or the renderer gave up): the posters stay, and touches still
 * get their answers. Returns `stop`.
 */
export function startStepLoop(step: (dt: number) => void): () => void {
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
