import type { JellyBrain } from "../brain/jelly-brain";
import type { JellyRenderer } from "./renderer";
import { VIEW_HALF } from "./shader";

/** Device pixels per CSS pixel: capped, and lowered when frames run slow (the shader's cost is per pixel). */
const MAX_SCALE = 1.5;
const MIN_SCALE = 0.6;
const SLOW_FRAME = 1 / 40;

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
  brain: JellyBrain;
  voiceLevel: () => number;
  userLevel: () => number;
  onFirstFrame: () => void;
};

/** Runs the brain and renderer every frame while the canvas is on screen and the tab visible. Returns `stop`. */
export function startFrameLoop(loop: Loop): () => void {
  const { canvas, renderer, brain, voiceLevel, userLevel, onFirstFrame } = loop;
  let frame = 0;
  let last = 0;
  let averageDt = 1 / 60;
  let scale = Math.min(window.devicePixelRatio || 1, MAX_SCALE);
  let onScreen = true;
  let drawn = false;

  const resize = () => {
    const { width, height } = canvas.getBoundingClientRect();
    renderer.resize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  };

  const adapt = (dt: number) => {
    averageDt = averageDt * 0.95 + dt * 0.05;
    if (averageDt > SLOW_FRAME && scale > MIN_SCALE) {
      scale = Math.max(MIN_SCALE, scale * 0.8);
      averageDt = 1 / 60;
      resize();
    }
  };

  const tick = (now: number) => {
    const dt = last === 0 ? 1 / 60 : (now - last) / 1000;
    last = now;
    brain.setVoiceLevel(voiceLevel());
    brain.setUserLevel(userLevel());
    renderer.draw(brain.step(dt));
    if (!drawn) {
      drawn = true;
      onFirstFrame();
    }
    adapt(dt);
    frame = requestAnimationFrame(tick);
  };

  const run = () => {
    cancelAnimationFrame(frame);
    if (onScreen && !document.hidden) {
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
