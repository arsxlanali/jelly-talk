import { describe, expect, it } from "vitest";
import { cast } from "@/features/characters/cast";
import type { Pose } from "../pose";
import { JellyBrain } from "./jelly-brain";

const look = cast.pip.look;
const FRAME = 1 / 60;

/** A random source near 1 schedules blinks and glances as late as possible, so a test isn't caught mid-blink. */
const brain = () => new JellyBrain(look, () => 0.999);

function run(b: JellyBrain, seconds: number): Pose[] {
  const poses: Pose[] = [];
  for (let t = 0; t < seconds; t += FRAME) poses.push(b.step(FRAME));
  return poses;
}

function last(poses: Pose[]): Pose {
  const pose = poses.at(-1);
  if (!pose) throw new Error("no frames were run");
  return pose;
}
const centre = { x: look.hitArea.x, y: look.hitArea.y };

describe("JellyBrain", () => {
  it("rests breathing gently, eyes open, a small smile", () => {
    const pose = last(run(brain(), 2));
    expect(pose.squashY).toBeGreaterThan(0.97);
    expect(pose.squashY).toBeLessThan(1.03);
    expect(pose.eyeOpen).toBeGreaterThan(0.9);
    expect(pose.smile).toBeGreaterThan(0.2);
    expect(pose.dentDepth).toBe(0);
  });

  it("dents, squashes and giggles when poked, then recovers", () => {
    const b = brain();
    run(b, 1);
    expect(b.poke(centre)).toBe(true);
    const reaction = run(b, 0.25);
    expect(Math.max(...reaction.map((p) => p.dentDepth))).toBeGreaterThan(0.05);
    expect(Math.min(...reaction.map((p) => p.squashY))).toBeLessThan(0.97);
    expect(Math.max(...reaction.map((p) => p.happy))).toBeGreaterThan(0.5);

    const after = last(run(b, 2.5));
    expect(after.dentDepth).toBeLessThan(0.005);
    expect(after.happy).toBeLessThan(0.1);
  });

  it("ignores a poke that misses the body", () => {
    const b = brain();
    expect(b.poke({ x: 1.1, y: 1.1 })).toBe(false);
    expect(last(run(b, 0.3)).dentDepth).toBe(0);
  });

  it("gets startled when poked again and again", () => {
    const b = brain();
    for (let i = 0; i < 4; i++) {
      b.poke(centre);
      run(b, 0.2);
    }
    expect(last(run(b, 0.2)).eyeOpen).toBeGreaterThan(1.2);
  });

  it("opens the mouth with its own voice and closes it after", () => {
    const b = brain();
    b.setVoiceLevel(0.8);
    expect(last(run(b, 0.3)).mouthOpen).toBeGreaterThan(0.5);
    b.setVoiceLevel(0);
    expect(last(run(b, 0.5)).mouthOpen).toBeLessThan(0.05);
  });

  it("looks up and away while thinking, and at the pointer otherwise", () => {
    const thinking = brain();
    thinking.setMood("thinking");
    const t = last(run(thinking, 1));
    expect(t.lookX).toBeGreaterThan(0.4);
    expect(t.lookY).toBeGreaterThan(0.4);

    const watching = brain();
    watching.setPointer({ x: -1.4, y: look.face.eyeY });
    expect(last(run(watching, 1)).lookX).toBeLessThan(-0.8);
  });

  it("holds still under reduced motion: no breathing, no squash or hop from a poke", () => {
    const b = brain();
    b.setCalm(true);
    b.poke(centre);
    const poses = run(b, 3);
    for (const pose of poses) {
      expect(pose.squashY).toBeCloseTo(1, 6);
      expect(pose.bounce).toBe(0);
      expect(pose.wobbleAmount).toBe(0);
    }
    expect(Math.max(...poses.map((p) => p.happy))).toBeGreaterThan(0.5);
  });

  it("blinks on its own", () => {
    const b = new JellyBrain(look, () => 0);
    expect(Math.min(...run(b, 3).map((p) => p.eyeOpen))).toBeLessThan(0.2);
  });
});
