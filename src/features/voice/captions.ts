/**
 * Live captions for the character's speech, with the word being spoken right now.
 *
 * Gemini Live sends no word timings, but a measured call (DEVLOG 2026-12-19) showed its transcript arrives in
 * chunks of about one second of speech, each just before the audio it belongs to. So each chunk is anchored at
 * "audio received so far" when it arrives, its words are spread over the audio until the next anchor, and the
 * current word is found from the audio actually played (which pauses when the stream stalls; a wall clock would not).
 */

/** The last chunk has no next anchor yet; assume about one second of speech, as measured. */
const LAST_CHUNK_SECONDS = 1;

type Anchor = { charStart: number; audioSeconds: number };
export type CaptionWord = { text: string; start: number };
export type Caption = { words: string[]; current: number };

export class CaptionTrack {
  private text = "";
  private anchors: Anchor[] = [];

  /** A transcript chunk, and how many seconds of this turn's audio had arrived when it did. */
  add(chunk: string, audioReceivedSeconds: number): void {
    this.anchors.push({ charStart: this.text.length, audioSeconds: audioReceivedSeconds });
    this.text += chunk;
  }

  /** Every word with the second (into the turn's audio) at which it is spoken. */
  words(): CaptionWord[] {
    return [...this.text.matchAll(/\S+/g)].map((match) => ({
      text: match[0],
      start: this.timeAt(match.index),
    }));
  }

  /** Words, and the index of the one being said after `playedSeconds` of the turn's audio (-1 before the first). */
  at(playedSeconds: number): Caption {
    const words = this.words();
    let current = -1;
    words.forEach((word, index) => {
      if (word.start <= playedSeconds) current = index;
    });
    return { words: words.map((word) => word.text), current };
  }

  private timeAt(char: number): number {
    let index = 0;
    for (let i = 0; i < this.anchors.length; i++) {
      if ((this.anchors[i]?.charStart ?? Infinity) <= char) index = i;
    }
    const anchor = this.anchors[index];
    if (!anchor) return 0;
    const next = this.anchors[index + 1];
    const endChar = next?.charStart ?? this.text.length;
    const endSeconds = next?.audioSeconds ?? anchor.audioSeconds + LAST_CHUNK_SECONDS;
    const share = (char - anchor.charStart) / Math.max(1, endChar - anchor.charStart);
    return anchor.audioSeconds + share * (endSeconds - anchor.audioSeconds);
  }
}

/** Words already sent but not yet spoken: shown, since text arrives about a second early, but never more than this. */
const MAX_WORDS_AHEAD = 8;

/**
 * The slice of a caption to show: at most `maxChars` (about two lines) around the current word. Words ahead get at
 * most a third of the room, the rest goes to what was just said, and the slice starts at a sentence where it can so
 * a line does not begin mid-thought.
 */
export function captionWindow({ words, current }: Caption, maxChars = 84): Caption {
  const at = Math.max(current, 0);
  const width = (index: number) => (words[index]?.length ?? 0) + 1;
  const lastAhead = Math.min(words.length, at + 1 + MAX_WORDS_AHEAD);
  let ahead = 0;
  let end = at + 1;
  while (end < lastAhead && ahead + width(end) <= maxChars / 3) {
    ahead += width(end);
    end += 1;
  }
  let length = width(at) + ahead;
  let start = at;
  while (start > 0 && length + width(start - 1) <= maxChars) {
    length += width(start - 1);
    start -= 1;
  }
  const sentenceStart = findSentenceStart(words, start, at);
  return { words: words.slice(sentenceStart, end), current: current - sentenceStart };
}

/** The first word after a sentence end between `from` and `upTo`, or `from` when there is none. */
function findSentenceStart(words: string[], from: number, upTo: number): number {
  if (from === 0) return 0;
  for (let i = from; i <= upTo; i++) {
    if (/[.!?]["')\]]?$/.test(words[i - 1] ?? "")) return i;
  }
  return from;
}
