import { describe, expect, it } from "vitest";
import { stageBeat, type BeatAt } from "./stage-beats";

const at = (now: Partial<BeatAt>): BeatAt => ({
  busy: false,
  settingUp: false,
  playing: false,
  caller: "miso",
  picked: "miso",
  scene: undefined,
  ...now,
});

describe("the talk stage's beat", () => {
  it("stays in Miso's own room until a scene is picked, then becomes that place for the card and the call", () => {
    expect(stageBeat(at({ settingUp: true })).room).toBe("miso");
    expect(stageBeat(at({ settingUp: true, scene: "hotel" })).room).toBe("hotel");
    expect(stageBeat(at({ busy: true, scene: "cafe" })).room).toBe("cafe");
  });

  it("gives each place its own beat, so the stage changes room when the scene does", () => {
    const ids = [undefined, "cafe", "hotel"] as const;
    expect(new Set(ids.map((scene) => stageBeat(at({ settingUp: true, scene })).id)).size).toBe(3);
  });

  it("never takes another friend to the scene Miso played last", () => {
    expect(stageBeat(at({ busy: true, caller: "sterling", picked: "sterling", scene: "cafe" })).room).toBe(
      "sterling",
    );
  });
});
