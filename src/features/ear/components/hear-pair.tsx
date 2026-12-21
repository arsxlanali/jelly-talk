"use client";

import { Button } from "@/components/ui/button";
import { SoundIcon } from "@/components/ui/icons";
import { SameHeight } from "@/components/ui/same-height";
import { earClip, type EarVoice } from "@/features/characters/sound-pairs";
import { useClipPlayer } from "../hooks/use-clip-player";

type Props = { words: readonly [string, string]; voice: EarVoice };

/** Two words that blur together, each playable, in one voice: Bloop's game in one tap, before anyone pays. */
export function HearPair({ words, voice }: Props) {
  const { play, failed } = useClipPlayer();
  return (
    <div className="flex w-full max-w-md flex-col gap-3">
      {/* Side by side, as the two words are in the round itself. */}
      <div
        role="group"
        aria-label={`Hear “${words[0]}” and “${words[1]}”`}
        className="grid grid-cols-2 gap-3"
      >
        {words.map((word) => (
          <Button
            key={word}
            kind="pale"
            size="lg"
            className="font-display text-xl"
            onClick={() => play(earClip(word, voice))}
          >
            <SoundIcon />
            {word}
          </Button>
        ))}
      </div>
      <SameHeight
        shown={failed ? "failed" : "hint"}
        versions={{
          hint: <p className="text-world-muted">Tap a word to hear it.</p>,
          failed: (
            <p className="font-semibold text-pretty">
              That word didn’t play. Check your sound is on, then tap it again.
            </p>
          ),
        }}
      />
    </div>
  );
}
