import { cefrBands, type CefrBand, type SpokenRange } from "./schema";

export type ShownRange = { label: string; evidence: string };

const rank = (band: CefrBand) => cefrBands.indexOf(band);

/**
 * What the result screen may say about the model's range: the bands in order and the quoted line, or null when there
 * is nothing honest to show. A range wider than two neighbouring bands says the model couldn't tell, so it is dropped
 * rather than shown as a level.
 */
export function speakingRange(range: SpokenRange | null | undefined): ShownRange | null {
  if (!range) return null;
  const [low, high] = rank(range.low) <= rank(range.high) ? [range.low, range.high] : [range.high, range.low];
  if (rank(high) - rank(low) > 1) return null;
  const evidence = range.evidence.trim();
  if (!evidence) return null;
  return { label: low === high ? `Around ${low}` : `Likely ${low}–${high}`, evidence };
}
