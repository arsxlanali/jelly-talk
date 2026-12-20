"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import type { JellyBrain, TouchReaction } from "../brain/jelly-brain";

type Point = { x: number; y: number };

/**
 * What a touch landed on: the character's brain, how to turn a screen point into its body units (kept for the whole
 * gesture, so a drag keeps pulling the same character), and how many body units a screen pixel is.
 */
export type TouchTarget = {
  brain: JellyBrain;
  at: (clientX: number, clientY: number) => Point;
  unitsPerPixel: number;
};
type Sample = { t: number; x: number; y: number };

/** Pointer speed (body units per second) below which a touch is gentle, and above which it is a full hit. */
const GENTLE_SPEED = 3;
const FULL_HIT_SPEED = 10;
/** A press released this quickly after a fast swipe is a slap, the touch-screen way to hit. */
const SLAP_SECONDS = 0.3;
const SPEED_WINDOW_MS = 80;

const strengthOf = (speed: number) =>
  Math.min(1, Math.max(0, (speed - GENTLE_SPEED) / (FULL_HIT_SPEED - GENTLE_SPEED)));

/** Speed and direction of the pointer over its last few samples, in body units per second (y up). */
function velocityOf(samples: Sample[], unitsPerPixel: number): { speed: number; direction: Point } {
  const first = samples[0];
  const last = samples.at(-1);
  if (!first || !last || last.t - first.t <= 0) return { speed: 0, direction: { x: 0, y: 0 } };
  const dx = (last.x - first.x) * unitsPerPixel;
  const dy = -(last.y - first.y) * unitsPerPixel;
  const length = Math.hypot(dx, dy);
  const speed = (length / (last.t - first.t)) * 1000;
  return { speed, direction: length === 0 ? { x: 0, y: 0 } : { x: dx / length, y: dy / length } };
}

/**
 * Touch handling for a jelly: tap to poke, come in fast (or slap with a quick swipe) to hit, hold and drag to
 * stretch, two fingers to pinch. Every outcome is reported through `onReaction`, so the page can answer it.
 */
export function useJellyTouch(
  find: (clientX: number, clientY: number) => TouchTarget | undefined,
  onReaction: (reaction: TouchReaction) => void,
) {
  const samples = useRef<Sample[]>([]);
  const pointers = useRef(new Map<number, Point>());
  const target = useRef<TouchTarget | undefined>(undefined);
  const press = useRef<{ at: Point; startedAt: number } | undefined>(undefined);
  const pinchFrom = useRef<number | undefined>(undefined);
  const report = (reaction: TouchReaction | undefined) => reaction && onReaction(reaction);

  // The approach before a press tells a tap from a hit, so the pointer is sampled even before it touches.
  useEffect(() => {
    const track = (event: PointerEvent) => {
      const now = performance.now();
      samples.current = [
        ...samples.current.filter((s) => now - s.t <= SPEED_WINDOW_MS),
        { t: now, x: event.clientX, y: event.clientY },
      ];
    };
    window.addEventListener("pointermove", track);
    return () => window.removeEventListener("pointermove", track);
  }, []);

  const bodyPoint = (event: { clientX: number; clientY: number }) =>
    target.current?.at(event.clientX, event.clientY);
  const spread = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  /** The line between the two fingers, in radians with y up: the body squashes along it. */
  const fingerAngle = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.atan2(a.y - b.y, b.x - a.x) : 0;
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    // A second finger pinches whoever the first one is holding.
    const found = pointers.current.size === 0 ? find(event.clientX, event.clientY) : target.current;
    if (!found) return;
    target.current = found;
    const { brain } = found;
    const point = found.at(event.clientX, event.clientY);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    event.currentTarget.setPointerCapture(event.pointerId);
    if (pointers.current.size === 2) {
      brain.release();
      pinchFrom.current = spread();
      return;
    }
    const { speed, direction } = velocityOf(samples.current, found.unitsPerPixel);
    report(brain.poke(point, strengthOf(speed), direction));
    if (brain.grab(point)) press.current = { at: point, startedAt: performance.now() };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const brain = target.current?.brain;
    if (!brain || !pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinchFrom.current) {
      report(brain.pinch(spread() / pinchFrom.current, fingerAngle()));
      return;
    }
    const point = bodyPoint(event);
    if (point) report(brain.pull(point));
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLElement>) => {
    const found = target.current;
    const brain = found?.brain;
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) target.current = undefined;
    if (!found || !brain) return;
    if (pinchFrom.current) {
      if (pointers.current.size < 2) {
        pinchFrom.current = undefined;
        report(brain.pinch(undefined));
      }
      return;
    }
    const stretch = brain.release();
    const slap = slapOf(press.current, velocityOf(samples.current, found.unitsPerPixel));
    press.current = undefined;
    report(slap ? brain.poke(slap.at, slap.strength, slap.direction) : stretch);
  };

  return { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd };
}

/** A quick, fast swipe that started on the body: hit it where it was pressed, in the swipe's direction. */
function slapOf(
  press: { at: Point; startedAt: number } | undefined,
  { speed, direction }: { speed: number; direction: Point },
) {
  if (!press || (performance.now() - press.startedAt) / 1000 > SLAP_SECONDS) return undefined;
  const strength = strengthOf(speed);
  return strength > 0 ? { at: press.at, strength, direction } : undefined;
}
