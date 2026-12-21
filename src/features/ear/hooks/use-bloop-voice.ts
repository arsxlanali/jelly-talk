"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { earClipsRecorded } from "@/features/characters/ear-lines";
import { logger } from "@/lib/logger";
import { VoiceMeter } from "@/lib/voice-meter";
import { earAudio } from "../answer-feedback";
import { bloopSays, sayingMs, type EarSayMoment, type EarSaying } from "../bloop-says";

/** The bubble stays a moment after the words end, so the last one can be read. */
const LINGER_MS = 900;

/** Bloop's clips, decoded once: a line said twice in a session doesn't download twice. */
const decoded = new Map<string, Promise<AudioBuffer>>();

function clipBuffer(context: AudioContext, url: string): Promise<AudioBuffer> {
  const known = decoded.get(url);
  if (known) return known;
  const loading = fetch(url)
    .then((response) => response.arrayBuffer())
    .then((bytes) => context.decodeAudioData(bytes));
  decoded.set(url, loading);
  return loading;
}

type Speaker = { context: AudioContext; meter: VoiceMeter; playing: AudioBufferSourceNode | undefined };

/**
 * Says a saying's clips one after another (a jab, then the tip) through the meter, so his mouth follows them.
 * Tells `onClip` each clip's length as it starts; a line that won't load is skipped.
 */
async function speakInTurn(
  speaker: Speaker,
  lines: EarSaying,
  isCurrent: () => boolean,
  onClip: (seconds: number) => void,
): Promise<void> {
  for (const line of lines) {
    const buffer = await clipBuffer(speaker.context, line.clip).catch((error: unknown) => {
      logger.debug("ear_line_unplayed", { error, clip: line.clip });
      return undefined;
    });
    if (!buffer || !isCurrent()) return;
    const source = new AudioBufferSourceNode(speaker.context, { buffer });
    source.connect(speaker.meter.input);
    speaker.playing = source;
    onClip(buffer.duration);
    await new Promise<void>((done) => {
      source.onended = () => done();
      source.start();
    });
    if (speaker.playing === source) speaker.playing = undefined;
  }
}

/** Cuts off the line playing now, if any (its `onended` still fires, so the saying it was part of ends too). */
function silence(speaker: Speaker | undefined): void {
  if (!speaker?.playing) return;
  speaker.playing.stop();
  speaker.playing = undefined;
}

/** The speaker, made with the round's audio context on first use. */
function useSpeaker() {
  const speaker = useRef<Speaker>(undefined);
  const get = useCallback(() => {
    const context = earAudio();
    if (!context) return undefined;
    speaker.current ??= { context, meter: new VoiceMeter(context), playing: undefined };
    return speaker.current;
  }, []);
  const stop = useCallback(() => silence(speaker.current), []);
  // Read every animation frame by the stage: silent unless a line is playing.
  const voiceLevel = useCallback(() => (speaker.current?.playing ? speaker.current.meter.level() : 0), []);
  const voiceTone = useCallback(() => (speaker.current?.playing ? speaker.current.meter.toneHz() : 0), []);
  return { get, stop, voiceLevel, voiceTone };
}

/**
 * Bloop's voice in the Ear round: what he says shows in his speech bubble and, once his clips are recorded, is
 * spoken in his own voice, with his mouth following it (`voiceLevel`, `voiceTone`). `quietFor` says how long
 * he has been silent (negative while he talks), so the next word never talks over him; `forget` starts a new round's memory, so he doesn't repeat himself.
 */
export function useBloopVoice() {
  const [saying, setSaying] = useState<{ lines: EarSaying; id: number }>();
  const said = useRef(new Set<string>());
  const hide = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** When he stops (or stopped) talking out loud; -Infinity before he has said anything. */
  const talkingUntil = useRef(-Infinity);
  const current = useRef(0);
  const speaker = useSpeaker();

  /** Stops his voice mid-line, the rest of the saying too; what he said stays in the bubble to read. */
  const quiet = useCallback(() => {
    speaker.stop();
    talkingUntil.current = Math.min(talkingUntil.current, performance.now());
    current.current += 1;
  }, [speaker]);
  const hush = useCallback(() => {
    quiet();
    clearTimeout(hide.current);
    setSaying(undefined);
  }, [quiet]);
  useEffect(() => () => clearTimeout(hide.current), []);

  const say = useCallback(
    (moment: EarSayMoment) => {
      const lines = bloopSays(moment, said.current);
      hush();
      if (lines.length === 0) return;
      for (const line of lines) said.current.add(line.text);
      const ms = sayingMs(lines);
      const id = current.current;
      setSaying({ lines, id: performance.now() });
      hide.current = setTimeout(() => setSaying(undefined), ms + LINGER_MS);
      const voice = earClipsRecorded ? speaker.get() : undefined;
      if (!voice) return;
      talkingUntil.current = performance.now() + ms;
      // Until a clip starts, its length is guessed from its words; once it plays, its real length counts.
      const playing = (seconds: number) => {
        talkingUntil.current = performance.now() + seconds * 1000;
      };
      void speakInTurn(voice, lines, () => current.current === id, playing).then(() => {
        if (current.current === id) talkingUntil.current = performance.now();
      });
    },
    [hush, speaker],
  );
  const quietFor = useCallback(() => performance.now() - talkingUntil.current, []);

  const forget = useCallback(() => said.current.clear(), []);
  const bubble = saying && { line: { text: saying.lines.map((line) => line.text).join(" ") }, id: saying.id };
  return {
    bubble,
    say,
    hush,
    quiet,
    forget,
    quietFor,
    voiceLevel: speaker.voiceLevel,
    voiceTone: speaker.voiceTone,
  };
}
