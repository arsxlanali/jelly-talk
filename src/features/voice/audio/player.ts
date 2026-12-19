import { decodePcm16, OUTPUT_SAMPLE_RATE } from "./pcm";

/**
 * Gapless playback of streamed 24 kHz PCM16 chunks. Each chunk is scheduled right after the previous one;
 * `interrupt()` stops everything queued, for when the user talks over the character. Everything plays through an
 * analyser, so `level()` is the loudness of what the user hears right now, not of what just arrived.
 */
export class PcmPlayer {
  private readonly sources = new Set<AudioBufferSourceNode>();
  private readonly analyser: AnalyserNode;
  private readonly samples: Float32Array<ArrayBuffer>;
  private nextStartTime = 0;

  constructor(
    private readonly context: AudioContext,
    private readonly onTurnAudioStart?: () => void,
  ) {
    // ~20 ms of audio at 48 kHz: one syllable's worth of loudness per animation frame.
    this.analyser = new AnalyserNode(context, { fftSize: 1024 });
    this.analyser.connect(context.destination);
    this.samples = new Float32Array(this.analyser.fftSize);
  }

  /** Loudness (RMS, 0–1) of the audio playing at this moment. */
  level(): number {
    if (this.sources.size === 0) return 0;
    this.analyser.getFloatTimeDomainData(this.samples);
    let sum = 0;
    for (const sample of this.samples) sum += sample * sample;
    return Math.sqrt(sum / this.samples.length);
  }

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
    source.connect(this.analyser);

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
