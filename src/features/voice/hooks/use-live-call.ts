"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import type { CharacterId } from "@/features/characters/cast";
import { logger } from "@/lib/logger";
import { startMicCapture, type MicCapture } from "../audio/capture";
import { PcmPlayer } from "../audio/player";
import { appendTranscript, percentile, type TranscriptLine } from "../call-log";
import { geminiLiveProvider } from "../gemini/gemini-live";
import {
  voiceSessionGrantSchema,
  type VoiceConnection,
  type VoiceEvent,
  type VoiceProvider,
  type VoiceSessionGrant,
} from "../provider";

export type CallStatus = "idle" | "starting" | "live" | "ended" | "failed";
export type CallFailure =
  "mic_denied" | "mic_unavailable" | "mic_insecure" | "voice_disabled" | "unavailable" | "lost" | "expired";
type Outcome = CallFailure | "ended";

/** Mic level above which a chunk counts as speech (after the browser's noise suppression and gain control). */
const SPEECH_LEVEL = 0.02;

/** Everything one call owns; torn down together. Mutable on purpose: audio callbacks run outside React. */
type Call = {
  context: AudioContext;
  player: PcmPlayer;
  mic?: MicCapture;
  connection?: VoiceConnection;
  timer?: ReturnType<typeof setInterval>;
  startedAt: number;
  /** When the user last made sound; cleared once a reply starts, so each turn is measured once. */
  lastSpeechAt?: number;
  /** End of the user's speech → first audio of the reply, per turn: the delay a learner actually feels. */
  latenciesMs: number[];
  totalTokens: number;
};

function createCall(): Call {
  // Created inside the click handler: iOS Safari only lets audio start from a user gesture.
  const context = new AudioContext();
  const call: Call = {
    context,
    player: new PcmPlayer(context, () => {
      if (call.lastSpeechAt === undefined) return;
      call.latenciesMs.push(Math.round(performance.now() - call.lastSpeechAt));
      call.lastSpeechAt = undefined;
    }),
    startedAt: performance.now(),
    latenciesMs: [],
    totalTokens: 0,
  };
  return call;
}

/** Safe to run twice: End can land while the connection is still opening. */
function teardown(call: Call): void {
  clearInterval(call.timer);
  call.mic?.stop();
  call.connection?.close();
  call.player.interrupt();
  if (call.context.state !== "closed") void call.context.close();
}

function logCallEnd(call: Call, outcome: Outcome): void {
  logger.info("voice_call_ended", {
    outcome,
    seconds: Math.round((performance.now() - call.startedAt) / 1000),
    totalTokens: call.totalTokens,
    replies: call.latenciesMs.length,
    latencyP50Ms: percentile(call.latenciesMs, 50),
    latencyP90Ms: percentile(call.latenciesMs, 90),
  });
}

// Browsers hide the microphone API entirely on plain http (except localhost), which used to surface as "no
// microphone found" when the page was opened by LAN address on a phone.
const micFailure = (error: unknown): CallFailure => {
  if (!window.isSecureContext) return "mic_insecure";
  return error instanceof DOMException && error.name === "NotAllowedError" ? "mic_denied" : "mic_unavailable";
};

const refusalSchema = z.object({ error: z.string() });

async function requestGrant(character: CharacterId): Promise<VoiceSessionGrant | CallFailure> {
  try {
    const response = await fetch("/api/voice/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ character }),
    });
    const body: unknown = await response.json();
    if (!response.ok) {
      const refusal = refusalSchema.safeParse(body);
      return refusal.success && refusal.data.error === "voice_disabled" ? "voice_disabled" : "unavailable";
    }
    const grant = voiceSessionGrantSchema.safeParse(body);
    return grant.success ? grant.data : "unavailable";
  } catch {
    return "unavailable";
  }
}

/** Mic first, so a blocked mic never spends a token; then the token; then the provider session. */
async function openCall(
  call: Call,
  request: { character: CharacterId; provider: VoiceProvider },
  onEvent: (event: VoiceEvent) => void,
): Promise<VoiceSessionGrant | CallFailure> {
  try {
    call.mic = await startMicCapture(call.context, (pcm, level) => {
      if (level > SPEECH_LEVEL) call.lastSpeechAt = performance.now();
      call.connection?.sendAudio(pcm);
    });
  } catch (error) {
    return micFailure(error);
  }
  const grant = await requestGrant(request.character);
  if (typeof grant === "string") return grant;
  try {
    call.connection = await request.provider.connect(grant, onEvent);
    return grant;
  } catch (error) {
    logger.warn("voice_connect_failed", { detail: error instanceof Error ? error.message : String(error) });
    return "unavailable";
  }
}

/**
 * One voice call with a character: idle → starting → live → ended | failed. The time cap is enforced here and by
 * the token's own expiry on the provider side.
 */
export function useLiveCall(character: CharacterId, provider: VoiceProvider = geminiLiveProvider) {
  const [status, setStatus] = useState<CallStatus>("idle");
  const [failure, setFailure] = useState<CallFailure>();
  const [lines, setLines] = useState<TranscriptLine[]>([]);
  const [secondsLeft, setSecondsLeft] = useState<number>();
  const callRef = useRef<Call>(undefined);

  const finish = useCallback((call: Call, outcome: Outcome) => {
    // Late events from an older call (its socket closing after End) must not end the current one.
    if (callRef.current !== call) return;
    callRef.current = undefined;
    teardown(call);
    logCallEnd(call, outcome);
    setFailure(outcome === "ended" ? undefined : outcome);
    setStatus(outcome === "ended" ? "ended" : "failed");
  }, []);

  const handleEvent = useCallback(
    (call: Call, event: VoiceEvent) => {
      switch (event.type) {
        case "audio":
          return call.player.enqueue(event.pcm);
        case "interrupted":
          return call.player.interrupt();
        case "transcript":
          return setLines((current) => appendTranscript(current, event.speaker, event.text));
        case "usage":
          call.totalTokens = event.totalTokens;
          return;
        case "closing_soon":
          return logger.warn("voice_call_closing_soon", { secondsLeft: event.secondsLeft });
        case "closed":
          return finish(call, event.reason);
        case "turn_complete":
          return;
      }
    },
    [finish],
  );

  const startTimer = useCallback(
    (call: Call, maxSeconds: number) => {
      call.startedAt = performance.now();
      setSecondsLeft(maxSeconds);
      call.timer = setInterval(() => {
        const left = Math.max(0, Math.ceil(maxSeconds - (performance.now() - call.startedAt) / 1000));
        setSecondsLeft(left);
        if (left === 0) finish(call, "ended");
      }, 250);
    },
    [finish],
  );

  const start = useCallback(async () => {
    if (callRef.current) return;
    const call = createCall();
    callRef.current = call;
    setStatus("starting");
    setFailure(undefined);
    setLines([]);
    setSecondsLeft(undefined);
    const opened = await openCall(call, { character, provider }, (event) => handleEvent(call, event));
    if (typeof opened === "string") return finish(call, opened);
    // The user may have pressed End while we were connecting.
    if (callRef.current !== call) return teardown(call);
    startTimer(call, opened.maxSeconds);
    setStatus("live");
  }, [character, provider, finish, handleEvent, startTimer]);

  const end = useCallback(() => {
    if (callRef.current) finish(callRef.current, "ended");
  }, [finish]);

  useEffect(
    () => () => {
      const call = callRef.current;
      callRef.current = undefined;
      if (call) teardown(call);
    },
    [],
  );

  return { status, failure, lines, secondsLeft, start, end };
}
