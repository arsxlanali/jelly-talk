import { Modality } from "@google/genai";
import { describe, expect, it } from "vitest";
import { characterPrompts, characterVoices } from "./character-prompts";
import { LIVE_MODEL } from "./live-model";
import { buildTokenConfig, MAX_CALL_SECONDS } from "./voice-session";

const now = new Date("2026-12-19T12:00:00.000Z");
const plusSeconds = (s: number) => new Date(now.getTime() + s * 1000).toISOString();

describe("buildTokenConfig", () => {
  const config = buildTokenConfig("pip", now);

  it("allows exactly one session, opened within a minute", () => {
    expect(config.uses).toBe(1);
    expect(config.newSessionExpireTime).toBe(plusSeconds(60));
  });

  it("expires shortly after the call cap, so the token is the server-side backstop", () => {
    expect(config.expireTime).toBe(plusSeconds(MAX_CALL_SECONDS + 30));
  });

  it("locks the model, audio-only output, and the character's instructions and voice", () => {
    expect(config.liveConnectConstraints?.model).toBe(LIVE_MODEL);
    expect(config.liveConnectConstraints?.config?.responseModalities).toEqual([Modality.AUDIO]);
    expect(config.liveConnectConstraints?.config?.systemInstruction).toBe(characterPrompts.pip);
    expect(
      config.liveConnectConstraints?.config?.speechConfig?.voiceConfig?.prebuiltVoiceConfig?.voiceName,
    ).toBe(characterVoices.pip);
  });

  it("turns on transcription for both sides (feedback needs the user's words)", () => {
    expect(config.liveConnectConstraints?.config?.inputAudioTranscription).toEqual({});
    expect(config.liveConnectConstraints?.config?.outputAudioTranscription).toEqual({});
  });
});
