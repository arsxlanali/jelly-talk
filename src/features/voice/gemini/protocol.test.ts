import { describe, expect, it } from "vitest";
import { bytesToBase64 } from "../audio/pcm";
import { parseServerMessage, toVoiceEvents } from "./protocol";

const events = (payload: unknown) => {
  const message = parseServerMessage(JSON.stringify(payload));
  if (!message) throw new Error("did not parse");
  return toVoiceEvents(message);
};

describe("parseServerMessage", () => {
  it("returns undefined for non-JSON and for mismatched shapes, without throwing", () => {
    expect(parseServerMessage("not json")).toBeUndefined();
    expect(parseServerMessage(JSON.stringify({ serverContent: { turnComplete: "yes" } }))).toBeUndefined();
  });

  it("ignores fields we do not use", () => {
    expect(parseServerMessage(JSON.stringify({ setupComplete: {}, sessionResumptionUpdate: {} }))).toEqual({
      setupComplete: {},
    });
  });
});

describe("toVoiceEvents", () => {
  it("decodes audio parts and keeps transcripts and the turn end in order", () => {
    const pcm = Uint8Array.from([1, 2, 3, 4]);
    expect(
      events({
        serverContent: {
          modelTurn: {
            parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: bytesToBase64(pcm) } }],
          },
          outputTranscription: { text: "Hi, I'm Pip!" },
          turnComplete: true,
        },
      }),
    ).toEqual([
      { type: "audio", pcm },
      { type: "transcript", speaker: "character", text: "Hi, I'm Pip!" },
      { type: "turn_complete" },
    ]);
  });

  it("reports an interruption before anything else in the same message", () => {
    expect(events({ serverContent: { interrupted: true, inputTranscription: { text: "wait" } } })).toEqual([
      { type: "interrupted" },
      { type: "transcript", speaker: "user", text: "wait" },
    ]);
  });

  it("skips non-audio inline data and empty transcripts", () => {
    expect(
      events({
        serverContent: {
          modelTurn: { parts: [{ inlineData: { mimeType: "image/png", data: "" } }] },
          inputTranscription: { text: "" },
        },
      }),
    ).toEqual([]);
  });

  it("surfaces token usage and the provider's closing notice", () => {
    expect(
      events({
        usageMetadata: { promptTokenCount: 900, responseTokenCount: 100, totalTokenCount: 1000 },
        goAway: { timeLeft: "12.5s" },
      }),
    ).toEqual([
      { type: "usage", totalTokens: 1000, promptTokens: 900, responseTokens: 100 },
      { type: "closing_soon", secondsLeft: 12.5 },
    ]);
  });
});
