import { describe, expect, it } from "vitest";
import { SpeechEnvelope, TurnTracker, VowelShape, type SpeechFrame } from "./talk";

const FRAME = 1 / 60;
const LOUD = 0.2;
const QUIET = 0.0005;

function feed(envelope: SpeechEnvelope, rms: number, seconds: number): SpeechFrame[] {
  const frames: SpeechFrame[] = [];
  for (let t = 0; t < seconds; t += FRAME) frames.push(envelope.step(rms, FRAME));
  return frames;
}

const last = (frames: SpeechFrame[]): SpeechFrame => {
  const frame = frames.at(-1);
  if (!frame) throw new Error("no frames were fed");
  return frame;
};

describe("SpeechEnvelope", () => {
  it("stays shut on room noise", () => {
    expect(Math.max(...feed(new SpeechEnvelope(), QUIET, 1).map((f) => f.open))).toBe(0);
  });

  it("opens fast on speech and closes slower than it opened", () => {
    const envelope = new SpeechEnvelope();
    const opening = feed(envelope, LOUD, 0.1);
    const openedAt = opening.findIndex((f) => f.open > 0.6);
    const closing = feed(envelope, QUIET, 0.4);
    const closedAt = closing.findIndex((f) => f.open < 0.05);
    expect(openedAt).toBeGreaterThanOrEqual(0);
    expect(closedAt).toBeGreaterThan(openedAt);
    expect(last(closing).open).toBeLessThan(0.01); // a real pause shuts the mouth
  });

  it("closes the lips over a dip (an m, b or p) without snapping shut like a pause", () => {
    const envelope = new SpeechEnvelope();
    feed(envelope, LOUD, 0.3);
    const dip = feed(envelope, QUIET, 0.1);
    expect(dip[1]?.open).toBeGreaterThan(0.5);
    expect(last(dip).open).toBeLessThan(0.45);
    expect(last(dip).talking).toBe(true);
  });

  it("marks syllable onsets with a cooldown, and every fourth as stressed", () => {
    const envelope = new SpeechEnvelope();
    const frames: SpeechFrame[] = [];
    for (let i = 0; i < 8; i++) frames.push(...feed(envelope, QUIET, 0.15), ...feed(envelope, LOUD, 0.15));
    expect(frames.filter((f) => f.onset)).toHaveLength(8);
    expect(frames.filter((f) => f.emphasis)).toHaveLength(2);
  });

  it("counts as talking across a breath, not across a long silence", () => {
    const envelope = new SpeechEnvelope();
    feed(envelope, LOUD, 0.3);
    expect(last(feed(envelope, QUIET, 0.3)).talking).toBe(true);
    expect(last(feed(envelope, QUIET, 0.3)).talking).toBe(false);
  });
});

describe("VowelShape", () => {
  const speak = (shape: VowelShape, hz: number, seconds: number, talking = true) => {
    let value = 0;
    for (let t = 0; t < seconds; t += FRAME) value = shape.step(hz, talking, FRAME);
    return value;
  };

  it("rounds the lips on a dark vowel and widens them on a bright one, around the voice's own average", () => {
    const shape = new VowelShape();
    speak(shape, 1000, 1);
    expect(speak(shape, 600, 0.1)).toBeLessThan(-0.5);
    expect(speak(shape, 1700, 0.1)).toBeGreaterThan(0.5);
  });

  it("settles back to neutral on a steady voice, and when it goes quiet", () => {
    const shape = new VowelShape();
    speak(shape, 1000, 1);
    expect(speak(shape, 1700, 0.1)).toBeGreaterThan(0.5);
    // The average catches up with a voice that stays bright, so the lips relax.
    expect(Math.abs(speak(shape, 1700, 8))).toBeLessThan(0.1);
    speak(shape, 600, 0.2);
    expect(Math.abs(speak(shape, 0, 0.3, false))).toBeLessThan(0.05);
  });
});

describe("TurnTracker", () => {
  const silent: SpeechFrame = { open: 0, talking: false, silentFor: 5, onset: false, emphasis: false };
  const speaking: SpeechFrame = { open: 0.6, talking: true, silentFor: 0, onset: false, emphasis: false };
  const justStopped = (seconds: number): SpeechFrame => ({ ...silent, talking: true, silentFor: seconds });

  it("is idle outside a call", () => {
    expect(new TurnTracker().step(false, speaking, silent)).toBe("idle");
  });

  it("listens while the user talks, thinks shortly after they stop, speaks when the reply starts", () => {
    const turns = new TurnTracker();
    expect(turns.step(true, speaking, silent)).toBe("listening");
    expect(turns.step(true, justStopped(0.1), silent)).toBe("listening");
    expect(turns.step(true, justStopped(0.3), silent)).toBe("thinking");
    expect(turns.step(true, silent, speaking)).toBe("speaking");
    // After the reply, silence is waiting for the user again, not thinking.
    expect(turns.step(true, silent, silent)).toBe("listening");
  });
});
