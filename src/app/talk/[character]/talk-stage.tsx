"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { CharacterId } from "@/features/characters/cast";
import type { Mood } from "@/features/jelly/brain/expressions";
import { moodFromLine } from "@/features/jelly/brain/mood-from-line";
import { Jelly } from "@/features/jelly/components/jelly";
import { SpikeCall } from "@/features/voice/components/spike-call";
import { useLiveCall, type LiveCall } from "@/features/voice/hooks/use-live-call";

/** A mood read from the character's words fades back to neutral after this long. */
const MOOD_SECONDS = 4;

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

/** One live call, shared by the character (which listens and talks) and the call controls. */
export function TalkStage({
  character,
  name,
  children,
}: {
  character: CharacterId;
  name: string;
  children: ReactNode;
}) {
  const call = useLiveCall(character);
  const mood = useSpokenMood(call.lines);
  const inCall = call.status === "live";

  return (
    <>
      <Jelly
        character={character}
        mood={mood}
        inCall={inCall}
        voiceLevel={call.voiceLevel}
        userLevel={call.micLevel}
        className="size-72 self-center"
      />
      {children}
      <SpikeCall call={call} name={name} />
    </>
  );
}
