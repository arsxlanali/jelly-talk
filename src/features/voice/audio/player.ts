import { decodePcm16, OUTPUT_SAMPLE_RATE } from "./pcm";

/** The band the mouth's shape is read from: vowels' first two formants and sibilants. */
const TONE_FROM_HZ = 250;
const TONE_TO_HZ = 4000;

/**
 * Gapless playback of streamed 24 kHz PCM16 chunks. Each chunk is scheduled right after the previous one;
 * `interrupt()` stops everything queued, for when the user talks over the character. Everything plays through an
 * analyser, so `level()` is the loudness of what the user hears right now, not of what just arrived.
 */
export class PcmPlayer {
  private readonly sources = new Set<AudioBufferSourceNode>();
  private readonly analyser: AnalyserNode;
  private readonly samples: Float32Array<ArrayBuffer>;
  private readonly spectrum: Float32Array<ArrayBuffer>;
  private nextStartTime = 0;
  /** This reply's audio: each chunk's start time and offset into the reply, for captions that follow the voice. */
  private turn: { startAt: number; offset: number; duration: number }[] = [];
  private turnReceived = 0;
  private turnOpen = false;

  constructor(
    private readonly context: AudioContext,
    private readonly onTurnAudioStart?: () => void,
  ) {
    // ~20 ms of audio at 48 kHz: one syllable's worth of loudness per animation frame.
    this.analyser = new AnalyserNode(context, { fftSize: 1024 });
    this.analyser.connect(context.destination);
    this.samples = new Float32Array(this.analyser.fftSize);
    this.spectrum = new Float32Array(this.analyser.frequencyBinCount);
  }

  /**
   * How bright the voice playing now sounds: its spectral centroid (Hz) between 250 Hz and 4 kHz, where the vowels
   * and the hiss of an s are. 0 when nothing plays. The mouth's shape follows it (round when dark, wide when bright).
   */
  toneHz(): number {
    if (this.sources.size === 0) return 0;
    this.analyser.getFloatFrequencyData(this.spectrum);
    const binHz = this.context.sampleRate / this.analyser.fftSize;
    let weighted = 0;
    let total = 0;
    for (let bin = Math.ceil(TONE_FROM_HZ / binHz); bin <= TONE_TO_HZ / binHz; bin++) {
      const magnitude = 10 ** ((this.spectrum[bin] ?? -Infinity) / 20);
      weighted += magnitude * bin * binHz;
      total += magnitude;
    }
    return total > 0 ? weighted / total : 0;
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
    if (!this.turnOpen) {
      this.turn = [];
      this.turnReceived = 0;
      this.turnOpen = true;
    }
    const startAt = Math.max(now, this.nextStartTime);
    source.start(startAt);
    this.nextStartTime = startAt + buffer.duration;
    this.turn.push({ startAt, offset: this.turnReceived, duration: buffer.duration });
    this.turnReceived += buffer.duration;

    this.sources.add(source);
    source.onended = () => this.sources.delete(source);
  }

  /** Seconds of the current reply's audio that have arrived. */
  receivedSeconds(): number {
    return this.turnOpen ? this.turnReceived : 0;
  }

  /** Seconds of the current reply that have actually played (stalls in the stream pause it, unlike a clock). */
  playedSeconds(): number {
    const now = this.context.currentTime;
    let played = 0;
    for (const chunk of this.turn) {
      if (chunk.startAt > now) break;
      played = chunk.offset + Math.min(now - chunk.startAt, chunk.duration);
    }
    return played;
  }

  /** The reply is over (the provider said so): the next audio starts a new one. Played audio keeps counting. */
  endTurn(): void {
    this.turnOpen = false;
  }

  interrupt(): void {
    for (const source of this.sources) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    this.sources.clear();
    this.nextStartTime = 0;
    this.turnOpen = false;
  }
}
