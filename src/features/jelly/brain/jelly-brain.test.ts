import { describe, expect, it } from "vitest";
import { cast } from "@/features/characters/cast";
import type { Pose } from "../pose";
import { EARS_REST } from "./ears";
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
    expect(b.poke(centre)).toBe("poke");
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
    expect(b.poke({ x: 1.1, y: 1.1 })).toBeUndefined();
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

  it("stretches after a grabbed point, softly limited, and springs back with an overshoot on release", () => {
    const b = brain();
    run(b, 0.5);
    expect(b.grab(centre)).toBe(true);
    b.pull({ x: centre.x + 0.4, y: centre.y });
    const held = last(run(b, 0.5));
    expect(held.pullX).toBeGreaterThan(0.25);
    expect(held.pullX).toBeLessThan(0.4); // eased: less than the pointer moved
    expect(held.eyeOpen).toBeGreaterThan(1.1); // the stretched face

    b.release();
    const back = run(b, 1.5);
    expect(Math.min(...back.map((p) => p.pullX))).toBeLessThan(-0.02); // jiggles past rest
    expect(Math.abs(last(back).pullX)).toBeLessThan(0.02);
  });

  it("ignores a grab that misses the body", () => {
    const b = brain();
    expect(b.grab({ x: 1.1, y: 1.1 })).toBe(false);
    b.pull({ x: 0, y: 0 });
    expect(last(run(b, 0.3)).pullX).toBe(0);
  });

  it("tears a piece off on a hard pull, which flies back and melts in", () => {
    const b = brain();
    b.grab(centre);
    b.pull({ x: centre.x + 1.2, y: centre.y });
    const flying = last(run(b, 0.05));
    expect(flying.dropletRadius).toBeGreaterThan(0.1);
    expect(flying.dropletX).toBeGreaterThan(0.4);
    expect(flying.eyeOpen).toBeGreaterThan(1.1); // startled

    const later = last(run(b, 3));
    expect(later.dropletRadius).toBeLessThan(0.01);
    expect(Math.abs(later.pullX)).toBeLessThan(0.02);
  });

  it("turns its body towards the pointer", () => {
    const b = brain();
    b.setPointer({ x: 1.2, y: look.face.eyeY });
    expect(last(run(b, 1.5)).yaw).toBeGreaterThan(0.2);
    b.setPointer({ x: -1.2, y: look.face.eyeY });
    expect(last(run(b, 1.5)).yaw).toBeLessThan(-0.2);
  });

  it("takes a fast poke as a hit: knocked sideways, eyes squeezed shut, then a glare", () => {
    const b = brain();
    run(b, 0.5);
    expect(b.poke(centre, 1, { x: 1, y: 0 })).toBe("hit");
    const hit = run(b, 0.3);
    expect(Math.max(...hit.map((p) => p.shiftX))).toBeGreaterThan(0.08);
    expect(Math.min(...hit.map((p) => p.eyeOpen))).toBeLessThan(0.15);
    const glare = last(run(b, 0.6));
    expect(glare.browRaise).toBeLessThan(-0.3);
    expect(glare.browSlant).toBeLessThan(-0.5);
    expect(glare.smile).toBeLessThan(0);
    expect(Math.abs(last(run(b, 3)).shiftX)).toBeLessThan(0.02);
  });

  it("waves hello with one ear, then lets it rest", () => {
    const b = brain();
    const hello = run(b, 1).map((p) => p.earRight);
    expect(Math.max(...hello) - Math.min(...hello)).toBeGreaterThan(0.5);
    expect(last(run(b, 3)).earRight).toBeCloseTo(EARS_REST[1], 1);
  });

  it("flops its ears when hit, the tips swinging past their bases", () => {
    const b = brain();
    run(b, 3);
    b.poke(centre, 1, { x: 1, y: 0 });
    const hit = run(b, 0.5);
    expect(Math.max(...hit.map((p) => p.earTipLeft - p.earLeft))).toBeGreaterThan(0.9);
  });

  it("reports a pester after many pokes in a row", () => {
    const b = brain();
    const reactions = [0, 1, 2, 3].map(() => {
      run(b, 0.2);
      return b.poke(centre);
    });
    expect(reactions).toEqual(["poke", "poke", "poke", "pester"]);
  });

  it("slides the whole body with a drag, lagging behind the grabbed spot", () => {
    const b = brain();
    b.grab(centre);
    b.pull({ x: centre.x + 0.4, y: centre.y });
    const pose = last(run(b, 0.6));
    expect(pose.shiftX).toBeGreaterThan(0.05);
    expect(pose.shiftX).toBeLessThan(pose.pullX);
    expect(b.release()).toBe("stretch");
  });

  it("squashes along the pinch and widens across it, then springs back, reporting the pinch", () => {
    const b = brain();
    b.pinch(0.6, Math.PI / 2);
    const [x, , , y] = last(run(b, 0.4)).deform.inverse;
    // The inverse grows where the body shrinks: squashed top to bottom, wider side to side.
    expect(y).toBeGreaterThan(1.4);
    expect(x).toBeLessThan(0.9);
    expect(b.pinch(undefined)).toBe("pinch");
    const [rx, , , ry] = last(run(b, 3)).deform.inverse;
    expect(rx).toBeCloseTo(1, 1);
    expect(ry).toBeCloseTo(1, 1);
  });

  it("sends a ripple over the skin from a poke, which dies out", () => {
    const b = brain();
    b.poke(centre);
    const pose = last(run(b, 0.1));
    expect(pose.rippleAmount).toBeGreaterThan(0);
    expect(pose.rippleX).toBeCloseTo(centre.x);
    expect(last(run(b, 2)).rippleAmount).toBe(0);
  });

  it("keeps a held press sunk in until the finger drags it into a pull", () => {
    const b = brain();
    b.poke(centre);
    b.grab(centre);
    const pressed = last(run(b, 1)).dentDepth;
    expect(pressed).toBeGreaterThan(0.15);
    b.pull({ x: centre.x + 0.6, y: centre.y });
    expect(last(run(b, 1)).dentDepth).toBeLessThan(pressed / 3);
  });

  describe("in a call", () => {
    const inCall = () => {
      const b = brain();
      b.setInCall(true);
      return b;
    };

    it("picks up with a big smile and a head tilt, and waves goodbye when the call ends", () => {
      const b = brain();
      b.setInCall(true);
      const hello = last(run(b, 0.6));
      expect(hello.smile).toBeGreaterThan(0.7);
      expect(hello.tilt).toBeGreaterThan(0.1);
      run(b, 2);
      b.setInCall(false);
      expect(last(run(b, 0.6)).smile).toBeGreaterThan(0.7);
    });

    it("leans in and keeps eye contact while the user talks", () => {
      const b = inCall();
      b.setPointer({ x: 1.2, y: 0.8 }); // the pointer no longer steers the eyes in a call
      b.setUserLevel(0.2);
      const pose = last(run(b, 1));
      expect(pose.lean).toBeGreaterThan(0.08);
      expect(Math.abs(pose.lookX)).toBeLessThan(0.15);
    });

    it("starts thinking (eyes up and away) within a third of a second of the user stopping", () => {
      const b = inCall();
      b.setUserLevel(0.2);
      run(b, 1);
      b.setUserLevel(0);
      run(b, 0.33);
      // The gaze spring is still travelling; the direction is what shows the switch.
      const pose = last(run(b, 0.25));
      expect(pose.lookX).toBeGreaterThan(0.2);
      expect(pose.lookY).toBeGreaterThan(0.2);
    });

    it("talks with its mouth and shuts it on a pause in its own speech", () => {
      const b = inCall();
      b.setVoiceLevel(0.2);
      expect(last(run(b, 0.3)).mouthOpen).toBeGreaterThan(0.5);
      b.setVoiceLevel(0);
      expect(last(run(b, 0.4)).mouthOpen).toBeLessThan(0.05);
    });

    it("is all ears while listening: ears perked up, brows raised", () => {
      const b = inCall();
      b.setUserLevel(0.2);
      const pose = last(run(b, 2));
      expect(pose.browRaise).toBeGreaterThan(0.3);
      expect(pose.earLeft).toBeLessThan(EARS_REST[0] / 2);
      expect(pose.earTipLeft - pose.earLeft).toBeLessThan(EARS_REST[2] / 2);
    });

    it("deflates after a long silence, nudges the user, and cheers up when they talk", () => {
      const b = inCall();
      expect(last(run(b, 6)).smile).toBeGreaterThan(0.2); // a quiet start is not sadness yet
      const sad = last(run(b, 4));
      expect(sad.smile).toBeLessThan(0);
      expect(sad.browSlant).toBeGreaterThan(0.5);
      expect(sad.lookY).toBeLessThan(-0.3);
      expect(sad.earLeft).toBeGreaterThan(1.2);
      const nudge = run(b, 2);
      expect(Math.max(...nudge.map((p) => p.bounce))).toBeGreaterThan(0.02);
      b.setUserLevel(0.2);
      expect(last(run(b, 1)).browSlant).toBeLessThan(0.5);
    });

    it("blinks at a conversational rate: between 15 and 35 a minute", () => {
      const b = new JellyBrain(look, mulberry(7));
      b.setInCall(true);
      const poses = run(b, 60);
      const blinks = poses.filter((pose, i) => pose.eyeOpen < 0.3 && (poses[i - 1]?.eyeOpen ?? 1) >= 0.3);
      expect(blinks.length).toBeGreaterThanOrEqual(15);
      expect(blinks.length).toBeLessThanOrEqual(35);
    });
  });
});

/** A small seeded random source, so the blink-rate test is repeatable. */
function mulberry(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
