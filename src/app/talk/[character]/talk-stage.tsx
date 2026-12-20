"use client";

import { useEffect, useState } from "react";
import { cast, type CharacterId } from "@/features/characters/cast";
import type { Mood } from "@/features/jelly/brain/expressions";
import { moodFromLine } from "@/features/jelly/brain/mood-from-line";
import { Jelly } from "@/features/jelly/components/jelly";
import { SpeechBubble } from "@/features/jelly/components/speech-bubble";
import { useTouchAnswers } from "@/features/jelly/hooks/use-touch-answers";
import { CallDock } from "@/features/voice/components/call-dock";
import { CallEnded, MicPrimer, TranscriptPanel } from "@/features/voice/components/call-panels";
import { CaptionStrip } from "@/features/voice/components/caption-strip";
import { SoundIcon, SoundOffIcon } from "@/features/voice/components/icons";
import { TimeRing } from "@/features/voice/components/time-ring";
import { useLiveCall, type LiveCall } from "@/features/voice/hooks/use-live-call";

/** A mood read from the character's words fades back to neutral after this long. */
const MOOD_SECONDS = 4;
/** How long the character mopes when the time runs out mid-conversation. */
const TIMEOUT_SAD_SECONDS = 5;

/** The mood of the character's latest line, held briefly so the face reacts to what it just said. */
function useSpokenMood(lines: LiveCall["lines"]): Mood {
  const latest = lines.at(-1);
  const line = latest?.speaker === "character" ? latest.text : "";
  const spoken = moodFromLine(line);
  // The line whose mood has worn off; a new or longer line brings the mood back.
  const [fadedLine, setFadedLine] = useState<string>();

  useEffect(() => {
    if (!spoken) return;
    const timer = setTimeout(() => setFadedLine(line), MOOD_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [line, spoken]);

  return spoken && fadedLine !== line ? spoken : "neutral";
}

/** True for a few seconds after a call ran out of time: the character is sad it's over, then gets on with it. */
function useTimeoutSadness({ status, clock }: LiveCall): boolean {
  // The last clock of a call that ran out; a new call brings a new clock, so the sadness can come back.
  const ranOut = status === "ended" && clock?.left === 0 ? clock : undefined;
  const [faded, setFaded] = useState<object>();

  useEffect(() => {
    if (!ranOut) return;
    const timer = setTimeout(() => setFaded(ranOut), TIMEOUT_SAD_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [ranOut]);

  return ranOut !== undefined && faded !== ranOut;
}

type Panels = { captions: boolean; transcript: boolean };

/** C, M, T and Escape while a call is live; ignored with modifier keys so browser shortcuts keep working. */
function useCallShortcuts(call: LiveCall, live: boolean, setPanels: (update: (p: Panels) => Panels) => void) {
  const { muted, setMuted, end } = call;
  useEffect(() => {
    if (!live) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "c") setPanels((p) => ({ ...p, captions: !p.captions }));
      else if (key === "t") setPanels((p) => ({ ...p, transcript: !p.transcript }));
      else if (key === "m") setMuted(!muted);
      else if (key === "escape") end();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [live, muted, setMuted, end, setPanels]);
}

/**
 * The call screen: the character on a full-bleed stage, its live caption underneath, the controls in the thumb
 * zone. One layout that becomes a centred stage on desktop, with the transcript as a panel on the side.
 */
export function TalkStage({ character }: { character: CharacterId }) {
  const { name, mode } = cast[character];
  const call = useLiveCall(character);
  const spokenMood = useSpokenMood(call.lines);
  const mood = useTimeoutSadness(call) ? "sad" : spokenMood;
  const [panels, setPanels] = useState<Panels>({ captions: true, transcript: false });
  const live = call.status === "live";
  const connecting = call.status === "starting";
  useCallShortcuts(call, live, setPanels);
  const touch = useTouchAnswers({ character, inCall: live, sendNote: call.sendNote });
  const lastUserLine = call.lines.findLast((line) => line.speaker === "user")?.text;

  return (
    // On desktop the open transcript takes the right edge; the stage re-centres in what is left.
    <div className={`flex min-h-dvh flex-col ${panels.transcript && live ? "lg:pr-96" : ""}`}>
      <StageHeader name={name} mode={mode} live={live} soundOn={touch.soundOn} onSound={touch.toggleSound} />

      <section className="flex flex-1 flex-col items-center justify-center gap-8 px-6 pb-8">
        <div className="relative size-72 sm:size-80 lg:size-96">
          {live && call.clock && <TimeRing secondsLeft={call.clock.left} totalSeconds={call.clock.total} />}
          <Jelly
            character={character}
            mood={mood}
            inCall={live}
            voiceLevel={call.voiceLevel}
            userLevel={call.micLevel}
            onReaction={touch.onReaction}
            className="size-full"
          />
          <SpeechBubble bubble={touch.bubble} />
        </div>
        <p role="status" className="sr-only">
          {connecting ? `Calling ${name}…` : live ? `On a call with ${name}` : ""}
        </p>
        <StageBody call={call} name={name} captions={panels.captions} lastUserLine={lastUserLine} />
      </section>

      {(live || connecting) && (
        <div className="sticky bottom-0 flex justify-center px-4 pb-6">
          <CallDock
            muted={call.muted}
            captions={panels.captions}
            transcriptOpen={panels.transcript}
            onMute={call.setMuted}
            onCaptions={(captions) => setPanels((p) => ({ ...p, captions }))}
            onTranscript={(transcript) => setPanels((p) => ({ ...p, transcript }))}
            onEnd={call.end}
          />
        </div>
      )}
      <TranscriptPanel lines={call.lines} name={name} open={panels.transcript && live} />
    </div>
  );
}

type HeaderProps = { name: string; mode: string; live: boolean; soundOn: boolean; onSound: () => void };

/** Who you are talking to, and (outside a call) whether pokes are answered out loud. */
function StageHeader({ name, mode, live, soundOn, onSound }: HeaderProps) {
  return (
    <header className="flex items-baseline justify-between gap-4 px-6 pt-6">
      <h1 className="font-display text-2xl font-semibold">{name}</h1>
      <div className="flex items-center gap-2">
        <p className="text-sm font-semibold text-world-muted">{mode}</p>
        {!live && (
          <button
            type="button"
            aria-label={`${name}'s voice when you poke`}
            aria-pressed={soundOn}
            onClick={onSound}
            className="grid size-11 place-items-center rounded-full text-world-muted transition-transform duration-fast ease-standard hover:bg-world-soft active:scale-90 motion-reduce:transition-none"
          >
            {soundOn ? <SoundIcon /> : <SoundOffIcon />}
          </button>
        )}
      </div>
    </header>
  );
}

/** Failures before the call started belong with the start button; the rest end a call. */
const isStartFailure = (failure: LiveCall["failure"]) =>
  failure !== undefined && failure !== "lost" && failure !== "expired";

type BodyProps = { call: LiveCall; name: string; captions: boolean; lastUserLine?: string };

/** What sits under the character: the caption in a call, the ask before it, the handoff after it. */
function StageBody({ call, name, captions, lastUserLine }: BodyProps) {
  const start = () => void call.start();
  if (call.status === "live")
    return captions ? <CaptionStrip call={call} name={name} userLine={lastUserLine} /> : null;
  if (call.status === "ended" || (call.status === "failed" && !isStartFailure(call.failure)))
    return <CallEnded name={name} failure={call.failure} onAgain={start} />;
  return (
    <MicPrimer name={name} failure={call.failure} connecting={call.status === "starting"} onStart={start} />
  );
}
