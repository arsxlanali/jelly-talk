import { describe, expect, it } from "vitest";
import { interviewNotes } from "./feedback-model";

describe("interviewNotes", () => {
  it("names the role as quoted data and the level in plain words", () => {
    const notes = interviewNotes({ role: "Customer support", level: "senior" });
    expect(notes).toContain('"Customer support"');
    expect(notes).toContain("a senior role");
    expect(notes).toContain("nextTime");
  });
});
