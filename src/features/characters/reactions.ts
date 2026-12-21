import type { TouchReaction } from "@/features/jelly/brain/jelly-brain";
import type { CharacterId } from "./cast";

/** One thing a character says back to a touch: shown in a speech bubble, and spoken from `clip` when it exists. */
export type ReactionLine = { text: string; clip: string };

/**
 * What each character says when it is poked, hit, stretched or pinched outside a call. The clips are generated
 * once, in the character's own call voice, by scripts/generate-reaction-clips.mjs (which reads this file), so the
 * bubble and the sound always match. Cheeky about the situation, never about the learner.
 */
export const reactionLines: Record<CharacterId, Record<TouchReaction, readonly ReactionLine[]>> = {
  pip: {
    poke: [
      { text: "Hee! That tickles.", clip: "/audio/pip/poke-1.m4a" },
      { text: "Boop. Hi. Hello.", clip: "/audio/pip/poke-2.m4a" },
    ],
    hit: [
      { text: "Ow! Rude.", clip: "/audio/pip/hit-1.m4a" },
      { text: "Excuse me?! I'm delicate.", clip: "/audio/pip/hit-2.m4a" },
      { text: "Did you just slap me?", clip: "/audio/pip/hit-3.m4a" },
    ],
    pester: [
      { text: "Okay, I'm squishy. We get it.", clip: "/audio/pip/pester-1.m4a" },
      { text: "Stop. …Okay, one more.", clip: "/audio/pip/pester-2.m4a" },
    ],
    stretch: [
      { text: "Whoa, I'm not taffy!", clip: "/audio/pip/stretch-1.m4a" },
      { text: "Wheee! Okay, put me back.", clip: "/audio/pip/stretch-2.m4a" },
    ],
    tear: [{ text: "My bit! Give that back!", clip: "/audio/pip/tear-1.m4a" }],
    pinch: [
      { text: "Mmmph! Squished.", clip: "/audio/pip/pinch-1.m4a" },
      { text: "Hey! Personal space!", clip: "/audio/pip/pinch-2.m4a" },
    ],
  },
  sterling: {
    poke: [
      { text: "Yes? I'm listening.", clip: "/audio/sterling/poke-1.m4a" },
      { text: "A firm handshake would do.", clip: "/audio/sterling/poke-2.m4a" },
    ],
    hit: [
      { text: "Noted. Not a strong start.", clip: "/audio/sterling/hit-1.m4a" },
      { text: "I'll pretend that didn't happen.", clip: "/audio/sterling/hit-2.m4a" },
    ],
    pester: [
      { text: "Persistent. I'll put that down as a strength.", clip: "/audio/sterling/pester-1.m4a" },
      { text: "Shall we begin the interview instead?", clip: "/audio/sterling/pester-2.m4a" },
    ],
    stretch: [
      { text: "Please. Mind the collar.", clip: "/audio/sterling/stretch-1.m4a" },
      { text: "I do prefer to stand up straight.", clip: "/audio/sterling/stretch-2.m4a" },
    ],
    tear: [{ text: "I'll need that back before we start.", clip: "/audio/sterling/tear-1.m4a" }],
    pinch: [
      { text: "Composure. Composure.", clip: "/audio/sterling/pinch-1.m4a" },
      { text: "That is not in the job description.", clip: "/audio/sterling/pinch-2.m4a" },
    ],
  },
  miso: {
    poke: [
      { text: "Mm? Oh, hey. Ready to go?", clip: "/audio/miso/poke-1.m4a" },
      { text: "Easy. I bruise like a peach.", clip: "/audio/miso/poke-2.m4a" },
    ],
    hit: [
      { text: "Whoa. Bumpy flight.", clip: "/audio/miso/hit-1.m4a" },
      { text: "Okay, that one I felt.", clip: "/audio/miso/hit-2.m4a" },
    ],
    pester: [
      { text: "Still here. Not going anywhere without you.", clip: "/audio/miso/pester-1.m4a" },
      { text: "We could just… pick a scene?", clip: "/audio/miso/pester-2.m4a" },
    ],
    stretch: [
      { text: "Careful, that's my backpack.", clip: "/audio/miso/stretch-1.m4a" },
      { text: "Long way round. Fine by me.", clip: "/audio/miso/stretch-2.m4a" },
    ],
    tear: [{ text: "That bit had my passport in it.", clip: "/audio/miso/tear-1.m4a" }],
    pinch: [
      { text: "Hand luggage only, huh?", clip: "/audio/miso/pinch-1.m4a" },
      { text: "Squeezed like a middle seat.", clip: "/audio/miso/pinch-2.m4a" },
    ],
  },
};

/**
 * Whose clips are in public/audio. A character without them answers a touch with the bubble only, so the page never
 * asks for audio that isn't there. Sterling's and Miso's are written (above) but not recorded yet: run the clip
 * script, then set theirs to true.
 */
export const clipsRecorded: Record<CharacterId, boolean> = { pip: true, sterling: false, miso: false };

/**
 * In a call the live model answers a touch in its own voice. These notes tell it what just happened; it decides
 * what to say, then carries on with the conversation.
 */
export const touchNotes: Record<TouchReaction, string> = {
  poke: "The learner just poked you on screen. React in a few words, in character, then carry on.",
  hit: "The learner just smacked you on screen, quite hard. React with mock outrage in one short line, then carry on.",
  pester: "The learner keeps poking you on screen. Complain in one short line, in character, then carry on.",
  stretch: "The learner just stretched you like taffy on screen. React in one short line, then carry on.",
  tear: "The learner just pulled a blob off you on screen. Demand it back in one short line, then carry on.",
  pinch: "The learner just squished you with two fingers on screen. React in one short line, then carry on.",
};
