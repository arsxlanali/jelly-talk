import { describe, expect, it } from "vitest";
import { THINK_MS, TALK_HOLD_MS, turnOf } from "./turn";

describe("turnOf", () => {
  it("is thinking before the character's first word, since it opens the call", () => {
    expect(turnOf({ now: 1000, voiceAt: undefined, heardAt: undefined, hearing: false })).toBe("thinking");
  });

  it("stays talking through the short dips between words", () => {
    expect(turnOf({ now: 1000 + TALK_HOLD_MS - 1, voiceAt: 1000, heardAt: undefined, hearing: false })).toBe(
      "talking",
    );
  });

  it("is the user's turn once the character has gone quiet", () => {
    expect(turnOf({ now: 1000 + TALK_HOLD_MS, voiceAt: 1000, heardAt: undefined, hearing: false })).toBe(
      "yours",
    );
  });

  it("is listening while the user speaks", () => {
    expect(turnOf({ now: 5000, voiceAt: 1000, heardAt: 5000, hearing: true })).toBe("listening");
  });

  it("is thinking right after the user stops, then hands the turn back if no answer comes", () => {
    expect(turnOf({ now: 6000, voiceAt: 1000, heardAt: 5000, hearing: false })).toBe("thinking");
    expect(turnOf({ now: 5000 + THINK_MS, voiceAt: 1000, heardAt: 5000, hearing: false })).toBe("yours");
  });
});
