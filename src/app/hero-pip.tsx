"use client";

import { Jelly } from "@/features/jelly/components/jelly";
import { SpeechBubble } from "@/features/jelly/components/speech-bubble";
import { useTouchAnswers } from "@/features/jelly/hooks/use-touch-answers";

const noCall = () => undefined;

/** Pip on the landing: live, and answering a poke with a quip before the visitor has decided to talk. */
export function HeroPip() {
  const touch = useTouchAnswers({ character: "pip", inCall: false, sendNote: noCall });
  return (
    <div className="relative size-72 sm:size-80 lg:size-96">
      <Jelly character="pip" onReaction={touch.onReaction} className="size-full" />
      <SpeechBubble bubble={touch.bubble} />
    </div>
  );
}
