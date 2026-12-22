import { describe, expect, it } from "vitest";
import type { SceneResult } from "@/features/feedback/schema";
import type { TranscriptLine } from "@/features/voice/call-log";
import { checkSceneQuotes, interviewNotes, learnerSaid, sceneNotes } from "./feedback-model";

describe("interviewNotes", () => {
  it("names the role as quoted data and the level in plain words", () => {
    const notes = interviewNotes({ role: "Customer support", level: "senior" });
    expect(notes).toContain('"Customer support"');
    expect(notes).toContain("a senior role");
    expect(notes).toContain("nextTime");
  });

  it("adds the job ad's requirements when there was one, so nextTime can aim at them", () => {
    const notes = interviewNotes({
      role: "Nurse",
      level: "mid",
      brief: { company: null, requirements: ["Clear handovers"], focus: "Safe care." },
    });
    expect(notes).toContain('"Clear handovers"');
  });
});

const hotelCall: TranscriptLine[] = [
  { speaker: "character", text: "Good evening! Can I have your name?" },
  { speaker: "user", text: "Hello. I have a booking under Rivera, for two nights." },
  { speaker: "character", text: "I can see you, but your booking starts tomorrow night." },
  { speaker: "user", text: "Oh no. What can you do for tonight?" },
];

const result = (overrides: Partial<SceneResult> = {}): SceneResult => ({
  outcome: "got_it",
  evidence: "What can you do for tonight?",
  surprise: "handled",
  counterLine: {
    heard: "Your booking starts tomorrow night.",
    said: "Oh no.",
    better: "Could you move it to start tonight?",
  },
  tryNext: "Ask for the price before you agree.",
  ...overrides,
});

describe("learnerSaid", () => {
  it("finds the learner's words whatever speech-to-text did with capitals and punctuation", () => {
    expect(learnerSaid("what can you do for tonight", hotelCall)).toBe(true);
    expect(learnerSaid("I have a booking under Rivera…", hotelCall)).toBe(true);
  });

  it("refuses words the learner never said, Miso's lines, and parts of words", () => {
    expect(learnerSaid("Could you move my booking?", hotelCall)).toBe(false);
    expect(learnerSaid("your booking starts tomorrow", hotelCall)).toBe(false);
    expect(learnerSaid("ight", hotelCall)).toBe(false);
    expect(learnerSaid("…", hotelCall)).toBe(false);
  });
});

describe("checkSceneQuotes", () => {
  it("keeps quotes the learner really said", () => {
    expect(checkSceneQuotes(result(), hotelCall)).toEqual(result());
  });

  it("drops an invented quote and never lets a success stand without proof", () => {
    const checked = checkSceneQuotes(result({ evidence: "Please move my booking to tonight." }), hotelCall);
    expect(checked.evidence).toBeNull();
    expect(checked.outcome).toBe("partly");
  });

  it("leaves a failure a failure when its quote is dropped", () => {
    const checked = checkSceneQuotes(result({ outcome: "not_yet", evidence: "I give up." }), hotelCall);
    expect(checked.outcome).toBe("not_yet");
  });

  it("drops an invented reply at the moment that mattered", () => {
    const checked = checkSceneQuotes(
      result({
        counterLine: {
          heard: "It starts tomorrow.",
          said: "Then I sleep outside.",
          better: "What can you do?",
        },
      }),
      hotelCall,
    );
    expect(checked.counterLine.said).toBeNull();
  });
});

describe("sceneNotes", () => {
  it("tells the judge the goal and what went wrong, and to lean to partly when unsure", () => {
    const notes = sceneNotes("hotel");
    expect(notes).toContain("Get your room key tonight");
    expect(notes).toContain("starts tomorrow");
    expect(notes).toContain('When unsure, "partly"');
  });
});
