import { describe, expect, it } from "vitest";
import { callInstructions } from "./character-prompts";

const interview = { role: "Nurse", level: "mid" as const };
const last = { role: "Nurse", nextTime: "Open with your ward experience.", fixes: [] };

describe("callInstructions for Sterling's memory", () => {
  it("leaves out the phrases line after an interview with nothing to fix, so there is no empty list to fill", () => {
    const text = callInstructions("sterling", interview, { last });
    expect(text).toContain('"Open with your ward experience."');
    expect(text).not.toContain("Phrases they worked on");
  });

  it("lists the phrases they worked on when there were some", () => {
    const fixes = [{ said: "I care patients", better: "I care for patients" }];
    const text = callInstructions("sterling", interview, { last: { ...last, fixes } });
    expect(text).toContain('Phrases they worked on: "I care patients" became "I care for patients".');
  });
});
