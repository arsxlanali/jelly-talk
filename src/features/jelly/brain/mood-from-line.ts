import type { Mood } from "./expressions";

/**
 * Reads the mood of what the character is saying from its own words (ADR 0007 keeps the model out of the face:
 * the docs do not promise a mood tool call lands mid-sentence). Later cues in a line win, as people's faces follow
 * the end of what they say. Undefined means no cue: keep the current mood.
 */
const cues: { mood: Mood; pattern: RegExp }[] = [
  { mood: "surprised", pattern: /\b(no way|wait|what\?|really\?|wow|whoa|seriously)\b|!\?/i },
  {
    mood: "encouraging",
    pattern: /\b(well done|good job|nice one|brilliant|you got it|great answer|exactly)\b/i,
  },
  // Mock sadness is half of Pip's act ("Ugh, you went WITHOUT me?"), so the face should sag with the words.
  {
    mood: "sad",
    pattern: /\b(oh no|ugh|sigh|poor (you|thing)|that's (so )?sad|sorry to hear|without me)\b/i,
  },
  {
    mood: "skeptical",
    pattern:
      /\b(hmm+|are you sure|really now|if you say so|likely story|i don't buy (it|that)|suspicious)\b/i,
  },
  { mood: "happy", pattern: /\b(ha(ha)+|he(he)+|lol|love|amazing|awesome|yay|fun|great|nice|cool)\b/i },
];

export function moodFromLine(line: string): Mood | undefined {
  let best: { mood: Mood; at: number } | undefined;
  for (const { mood, pattern } of cues) {
    const at = lastMatch(line, pattern);
    if (at !== undefined && (best === undefined || at > best.at)) best = { mood, at };
  }
  return best?.mood;
}

function lastMatch(line: string, pattern: RegExp): number | undefined {
  const global = new RegExp(pattern.source, `${pattern.flags}g`);
  let at: number | undefined;
  for (const match of line.matchAll(global)) at = match.index;
  return at;
}
