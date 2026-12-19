import type { Speaker } from "./provider";

export type TranscriptLine = { speaker: Speaker; text: string };

/** Transcription arrives in small chunks; consecutive chunks from the same speaker belong to one line. */
export function appendTranscript(lines: TranscriptLine[], speaker: Speaker, text: string): TranscriptLine[] {
  const last = lines.at(-1);
  if (last?.speaker === speaker) return [...lines.slice(0, -1), { speaker, text: last.text + text }];
  return [...lines, { speaker, text: text.trimStart() }];
}

/** Nearest-rank percentile; undefined when there are no samples. */
export function percentile(samples: readonly number[], p: number): number | undefined {
  if (samples.length === 0) return undefined;
  const sorted = [...samples].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[rank - 1];
}
