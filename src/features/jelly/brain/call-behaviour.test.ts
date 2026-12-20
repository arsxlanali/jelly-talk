import { describe, expect, it } from "vitest";
import { CallBehaviour, type CallBeat } from "./call-behaviour";

const FRAME = 1 / 60;
const quiet = { rms: 0, hz: 0 };

/** Steps a call for `seconds`, the user's mic and the character's voice given per frame. */
function run(call: CallBehaviour, seconds: number, user: (t: number) => number, voice = (_t: number) => 0) {
  const beats: CallBeat[] = [];
  for (let t = 0; t < seconds; t += FRAME)
    beats.push(call.step(FRAME, true, { rms: voice(t), hz: 900 }, user(t)));
  return beats;
}

/** Speech as syllables: 0.15 s loud, 0.1 s quiet. */
const syllables = (t: number) => (t % 0.25 < 0.15 ? 0.2 : 0);

describe("CallBehaviour", () => {
  it("nods where the user pauses, not on every syllable", () => {
    const call = new CallBehaviour(1, () => 0);
    const talking = run(call, 1.5, syllables);
    expect(talking.filter((beat) => beat.nod > 0).length).toBeLessThanOrEqual(1);
    const pause = run(call, 0.4, () => 0);
    expect(pause.some((beat) => beat.nod > 1)).toBe(true);
  });

  it("sways its head slowly while it thinks", () => {
    const call = new CallBehaviour(1, () => 0);
    run(call, 1, syllables);
    const thinking = run(call, 2, () => 0).filter((beat) => beat.phase === "thinking");
    const tilts = thinking.map((beat) => beat.tilt);
    expect(Math.max(...tilts) - Math.min(...tilts)).toBeGreaterThan(0.1);
  });

  it("tips its head to the other side with each new phrase it says", () => {
    const call = new CallBehaviour(1, () => 0);
    const phrase = () =>
      run(call, 0.6, () => 0, syllables)
        .filter((b) => b.phase === "speaking")
        .at(-1)?.tilt;
    const first = phrase();
    run(call, 0.4, () => 0);
    const second = phrase();
    expect(first).toBeDefined();
    expect(Math.sign(first ?? 0)).toBe(-Math.sign(second ?? 0));
    expect(call.step(FRAME, false, quiet, 0).tilt).toBe(0);
  });
});
