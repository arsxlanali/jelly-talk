/** The band the mouth's shape is read from: vowels' first two formants and sibilants. */
const TONE_FROM_HZ = 250;
const TONE_TO_HZ = 4000;

/**
 * Listens to a character's voice as it plays, for its mouth: how loud it is and how bright it sounds, read every
 * animation frame. Connect what plays into `input`; it passes through to the speakers. Shared by a call's streamed
 * voice and Bloop's recorded lines, so both characters' mouths move the same way.
 */
export class VoiceMeter {
  private readonly analyser: AnalyserNode;
  private readonly samples: Float32Array<ArrayBuffer>;
  private readonly spectrum: Float32Array<ArrayBuffer>;

  constructor(private readonly context: AudioContext) {
    // ~20 ms of audio at 48 kHz: one syllable's worth of loudness per animation frame.
    this.analyser = new AnalyserNode(context, { fftSize: 1024 });
    this.analyser.connect(context.destination);
    this.samples = new Float32Array(this.analyser.fftSize);
    this.spectrum = new Float32Array(this.analyser.frequencyBinCount);
  }

  get input(): AudioNode {
    return this.analyser;
  }

  /** Loudness (RMS, 0–1) of what plays at this moment. */
  level(): number {
    this.analyser.getFloatTimeDomainData(this.samples);
    let sum = 0;
    for (const sample of this.samples) sum += sample * sample;
    return Math.sqrt(sum / this.samples.length);
  }

  /**
   * How bright the voice sounds: its spectral centroid (Hz) between 250 Hz and 4 kHz, where the vowels and the hiss
   * of an s are. The mouth's shape follows it (round when dark, wide when bright).
   */
  toneHz(): number {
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
}
