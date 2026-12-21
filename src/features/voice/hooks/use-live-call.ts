"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { z } from "zod";
import type { CharacterId } from "@/features/characters/cast";
import type { InterviewRequest } from "@/features/characters/interview";
import type { PipTopic } from "@/features/characters/pip-topics";
import { track } from "@/lib/analytics";
import { logger } from "@/lib/logger";
import { startMicCapture, type MicCapture } from "../audio/capture";
import { PcmPlayer } from "../audio/player";
import { appendTranscript, percentile, type TranscriptLine } from "../call-log";
import { CallReport, type EndedBy } from "../call-report";
import { CaptionTrack, type Caption } from "../captions";
import { isCapFailure } from "../components/call-panels";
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
  | "mic_denied"
  | "mic_unavailable"
  | "mic_insecure"
  | "voice_disabled"
  /** This month's Plus seconds are used (the monthly pool, ADR 0011). */
  | "month_cap_reached"
  /** Today's seconds are used (per visitor, or per network: the server's usage guards). */
  | "cap_reached"
  | "ip_limited"
  /** The site's daily AI budget is spent. */
  | "spend_ceiling"
  | "not_entitled"
  | "unavailable"
  | "lost"
  | "expired";
type Outcome = CallFailure | "ended";

/** Mic level above which a chunk counts as speech (after the browser's noise suppression and gain control). */
const SPEECH_LEVEL = 0.02;
/** With this many seconds left, the character is asked to wrap up, so it ends the call itself, in character. */
const WRAP_UP_AT_SECONDS = 25;
const WRAP_UP_NOTE =
  "Time check from the app: about 20 seconds left. Finish your current thought, then end the call your way.";
/** A mic level older than this is stale (the mic stopped or the tab slept): treat it as silence. */
const MIC_LEVEL_TTL_MS = 120;

/** Everything one call owns; torn down together. Mutable on purpose: audio callbacks run outside React. */
type Call = {
  context: AudioContext;
  player: PcmPlayer;
  report: CallReport;
  mic?: MicCapture;
  connection?: VoiceConnection;
  timer?: ReturnType<typeof setInterval>;
  startedAt: number;
  /** When the user last made sound; cleared once a reply starts, so each turn is measured once. */
  lastSpeechAt?: number;
  /** End of the user's speech → first audio of the reply, per turn: the delay a learner actually feels. */
  latenciesMs: number[];
  totalTokens: number;
  /** Latest mic loudness and when it was measured, for the character to listen to. */
  micLevel: number;
  micLevelAt: number;
  wrapUpSent: boolean;
  /** The user's mic is muted: nothing is sent and the character hears silence. */
  muted: boolean;
  /** Captions of the character's latest reply; `captionOpen` is false once that reply is over. */
  caption?: CaptionTrack;
  captionOpen: boolean;
};

function createCall(character: CharacterId): Call {
  // Created inside the click handler: iOS Safari only lets audio start from a user gesture.
  const context = new AudioContext();
  const call: Call = {
    context,
    player: new PcmPlayer(context, () => {
      if (call.lastSpeechAt === undefined) return;
      call.latenciesMs.push(Math.round(performance.now() - call.lastSpeechAt));
      call.lastSpeechAt = undefined;
    }),
    report: new CallReport(character),
    startedAt: performance.now(),
    latenciesMs: [],
    totalTokens: 0,
    micLevel: 0,
    micLevelAt: 0,
    wrapUpSent: false,
    muted: false,
    captionOpen: false,
  };
  return call;
}

/**
 * Records caption timing for this turn (debug logs only, never the text) and says whether the line belongs in the
 * transcript. Interim text is provisional and repeated in the final transcript, so it is measured, not shown yet.
 */
function noteTranscript(call: Call, event: Extract<VoiceEvent, { type: "transcript" }>): boolean {
  if (event.interim) {
    logger.debug("voice_interim_transcript", { chars: event.text.length });
    return false;
  }
  if (event.speaker === "character") {
    if (!call.caption || !call.captionOpen) call.caption = new CaptionTrack();
    call.captionOpen = true;
    call.caption.add(event.text, call.player.receivedSeconds());
  }
  return true;
}

/** Once per call, near the end, so the character signs off in its own words instead of being cut off. */
function askToWrapUp(call: Call, secondsLeft: number): void {
  if (secondsLeft > WRAP_UP_AT_SECONDS || call.wrapUpSent) return;
  call.wrapUpSent = true;
  call.connection?.sendNote(WRAP_UP_NOTE);
}

/** The reply is over (finished, or the user talked over it): the next text and audio start a new one. */
function closeTurn(call: Call, interrupted: boolean): void {
  if (interrupted) call.player.interrupt();
  else call.player.endTurn();
  call.captionOpen = false;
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

/** Refusals the server explains; anything else is "unavailable". */
const refusalSchema = z.object({
  error: z.enum([
    "voice_disabled",
    "month_cap_reached",
    "cap_reached",
    "ip_limited",
    "spend_ceiling",
    "not_entitled",
  ]),
});

/** What a call is about, beyond who: Sterling's interview, or the topic picked for Pip. */
export type CallSetup = { interview?: InterviewRequest; topic?: PipTopic };

async function requestGrant(
  character: CharacterId,
  setup: CallSetup,
): Promise<VoiceSessionGrant | CallFailure> {
  try {
    const response = await fetch("/api/voice/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ character, ...setup }),
    });
    const body: unknown = await response.json();
    if (!response.ok) {
      const refusal = refusalSchema.safeParse(body);
      return refusal.success ? refusal.data.error : "unavailable";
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
  request: { character: CharacterId; setup: CallSetup; provider: VoiceProvider },
  onEvent: (event: VoiceEvent) => void,
): Promise<VoiceSessionGrant | CallFailure> {
  try {
    call.mic = await startMicCapture(call.context, (pcm, level) => {
      call.micLevelAt = performance.now();
      call.micLevel = call.muted ? 0 : level;
      if (call.muted) return;
      if (level > SPEECH_LEVEL) call.lastSpeechAt = call.micLevelAt;
      call.connection?.sendAudio(pcm);
    });
  } catch (error) {
    return micFailure(error);
  }
  const grant = await requestGrant(request.character, request.setup);
  if (typeof grant === "string") return grant;
  try {
    call.connection = await request.provider.connect(grant, onEvent);
    return grant;
  } catch (error) {
    logger.warn("voice_connect_failed", { detail: error instanceof Error ? error.message : String(error) });
    return "unavailable";
  }
}

/** The countdown: seconds left out of the call length the server granted. The cap lives on the server, not here. */
function useCallTimer(finish: (call: Call, outcome: Outcome, by: EndedBy) => void) {
  const [clock, setClock] = useState<{ left: number; total: number }>();
  const startTimer = useCallback(
    (call: Call, maxSeconds: number) => {
      call.startedAt = performance.now();
      setClock({ left: maxSeconds, total: maxSeconds });
      call.timer = setInterval(() => {
        const left = Math.max(0, Math.ceil(maxSeconds - (performance.now() - call.startedAt) / 1000));
        setClock({ left, total: maxSeconds });
        askToWrapUp(call, left);
        if (left === 0) finish(call, "ended", "cap");
      }, 250);
    },
    [finish],
  );
  return { clock, setClock, startTimer };
}

/** Who is calling, for the product events only: the server decides what they may do. */
export type Caller = { isAnonymous: boolean; tier: "free" | "plus" };

/** The caller as they are now: their account and plan can finish loading while a call connects. */
function useLatest(caller: Caller): RefObject<Caller> {
  const latest = useRef(caller);
  useEffect(() => {
    latest.current = caller;
  });
  return latest;
}

/** Leaving the page mid-call hangs up. */
function useHangUpOnLeave(callRef: RefObject<Call | undefined>): void {
  useEffect(
    () => () => {
      const call = callRef.current;
      callRef.current = undefined;
      if (!call) return;
      teardown(call);
      call.report.ended("user");
    },
    [callRef],
  );
}

/**
 * One voice call with a character: idle → starting → live → ended | failed. The time cap is enforced here and by
 * the token's own expiry on the provider side.
 */
export function useLiveCall(
  character: CharacterId,
  caller: Caller,
  provider: VoiceProvider = geminiLiveProvider,
) {
  const [status, setStatus] = useState<CallStatus>("idle");
  const [failure, setFailure] = useState<CallFailure>();
  const [lines, setLines] = useState<TranscriptLine[]>([]);
  /** The call's id on our server, once it has one: its transcript goes there when it ends (the result screen). */
  const [sessionId, setSessionId] = useState<string>();
  const callRef = useRef<Call>(undefined);
  /** The last call's setup: calling again repeats the same interview, or the same topic with Pip. */
  const setupRef = useRef<CallSetup>({});
  const callerRef = useLatest(caller);

  const finish = useCallback((call: Call, outcome: Outcome, by: EndedBy) => {
    // Late events from an older call (its socket closing after End) must not end the current one.
    if (callRef.current !== call) return;
    callRef.current = undefined;
    teardown(call);
    logCallEnd(call, outcome);
    call.report.ended(by);
    setFailure(outcome === "ended" ? undefined : outcome);
    setStatus(outcome === "ended" ? "ended" : "failed");
  }, []);

  const handleEvent = useCallback(
    (call: Call, event: VoiceEvent) => {
      switch (event.type) {
        case "audio":
          return call.player.enqueue(event.pcm);
        case "interrupted":
          return closeTurn(call, true);
        case "transcript":
          if (noteTranscript(call, event))
            setLines((current) => appendTranscript(current, event.speaker, event.text));
          return;
        case "usage":
          call.totalTokens = event.totalTokens;
          return;
        case "closing_soon":
          return logger.warn("voice_call_closing_soon", { secondsLeft: event.secondsLeft });
        case "closed":
          // Even a clean close was neither the learner's doing nor our time cap.
          return finish(call, event.reason, "error");
        case "turn_complete":
          return closeTurn(call, false);
      }
    },
    [finish],
  );

  const { clock, setClock, startTimer } = useCallTimer(finish);

  const start = useCallback(
    async (setup: CallSetup = setupRef.current) => {
      if (callRef.current) return;
      setupRef.current = setup;
      const call = createCall(character);
      callRef.current = call;
      setStatus("starting");
      setFailure(undefined);
      setLines([]);
      setClock(undefined);
      setSessionId(undefined);
      const opened = await openCall(call, { character, setup, provider }, (event) =>
        handleEvent(call, event),
      );
      if (typeof opened === "string") {
        if (isCapFailure(opened)) track("daily_cap_hit", { tier: callerRef.current.tier, reason: opened });
        return finish(call, opened, "error");
      }
      // The user may have pressed End while we were connecting.
      if (callRef.current !== call) return teardown(call);
      setSessionId(opened.sessionId);
      startTimer(call, opened.maxSeconds);
      call.report.started(callerRef.current.isAnonymous);
      setStatus("live");
    },
    [character, provider, callerRef, finish, handleEvent, startTimer, setClock],
  );

  const end = useCallback(() => {
    if (callRef.current) finish(callRef.current, "ended", "user");
  }, [finish]);

  useHangUpOnLeave(callRef);
  const levels = useCallLevels(callRef);
  const controls = useInCallControls(callRef);
  return { status, failure, lines, clock, sessionId, start, end, ...levels, ...controls };
}

/** Read every animation frame by the character, outside React: stable functions over whatever call is live. */
function useCallLevels(callRef: RefObject<Call | undefined>) {
  const voiceLevel = useCallback(() => callRef.current?.player.level() ?? 0, [callRef]);
  const voiceTone = useCallback(() => callRef.current?.player.toneHz() ?? 0, [callRef]);
  const micLevel = useCallback(() => {
    const call = callRef.current;
    return call && performance.now() - call.micLevelAt < MIC_LEVEL_TTL_MS ? call.micLevel : 0;
  }, [callRef]);
  // The character's current caption, following the audio actually played.
  const caption = useCallback((): Caption | undefined => {
    const call = callRef.current;
    return call?.caption?.at(call.player.playedSeconds());
  }, [callRef]);
  return { voiceLevel, voiceTone, micLevel, caption };
}

/**
 * What the screen can do to a live call. Mute stops sending the user's audio without ending the call (the session
 * and its cost carry on as normal). A note tells the model about something on screen (a poke, a hit), and it
 * answers in its own voice.
 */
function useInCallControls(callRef: RefObject<Call | undefined>) {
  const [muted, setMutedState] = useState(false);
  const setMuted = useCallback(
    (next: boolean) => {
      if (callRef.current) callRef.current.muted = next;
      setMutedState(next);
    },
    [callRef],
  );
  const sendNote = useCallback((text: string) => callRef.current?.connection?.sendNote(text), [callRef]);
  return { muted, setMuted, sendNote };
}

export type LiveCall = ReturnType<typeof useLiveCall>;
