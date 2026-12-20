import { decodePcm16, OUTPUT_SAMPLE_RATE } from "./pcm";

/**
 * Gapless playback of streamed 24 kHz PCM16 chunks. Each chunk is scheduled right after the previous one;
 * `interrupt()` stops everything queued, for when the user talks over the character.
 */
export class PcmPlayer {
  private readonly sources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;

  constructor(
    private readonly context: AudioContext,
    private readonly onTurnAudioStart?: () => void,
  ) {}

  /** True while audio is scheduled or playing. */
  get isPlaying(): boolean {
    return this.sources.size > 0;
  }

  enqueue(pcm: Uint8Array): void {
    const samples = decodePcm16(pcm);
    if (samples.length === 0) return;
    const buffer = this.context.createBuffer(1, samples.length, OUTPUT_SAMPLE_RATE);
    buffer.copyToChannel(samples, 0);

    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.context.destination);

    const now = this.context.currentTime;
    if (this.sources.size === 0) this.onTurnAudioStart?.();
    const startAt = Math.max(now, this.nextStartTime);
    source.start(startAt);
    this.nextStartTime = startAt + buffer.duration;

    this.sources.add(source);
    source.onended = () => this.sources.delete(source);
  }

  interrupt(): void {
    for (const source of this.sources) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    this.sources.clear();
    this.nextStartTime = 0;
  }
}
