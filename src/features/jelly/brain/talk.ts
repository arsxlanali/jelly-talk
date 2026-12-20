/**
 * Speech as the character's body hears it: loudness in, a mouth that opens and closes like speech (not like a level
 * meter), plus the moments worth reacting to. The recipe (gate, concave curve, fast attack, slow release, close on
 * real pauses, onset pulses) follows the lip-sync practice summarised in docs/research/character-call-ux.md.
 */

/** Below this level (dBFS) is silence: breath, room noise, the tail of an echo. */
const FLOOR_DB = -50;
/** The loudest the envelope expects at first; it adapts upwards if speech is louder. */
const START_PEAK_DB = -24;
/** The mouth opens fast (about 30 ms) and closes slower (about 100 ms), which removes the chatter. */
const ATTACK_SECONDS = 0.03;
const RELEASE_SECONDS = 0.1;
/** Quiet for this long is a real pause: the mouth shuts at once. Shorter dips (m, b, p) close it at release speed. */
const PAUSE_SECONDS = 0.12;
/** A syllable stands out when the level jumps this much (dB) within ONSET_WINDOW seconds. */
const ONSET_RISE_DB = 6;
const ONSET_WINDOW = 0.06;
const ONSET_COOLDOWN = 0.14;
/** Every Nth onset is stressed enough for a bigger reaction (brows, eyes). */
const EMPHASIS_EVERY = 3;
/** Speaking stays "on" across gaps shorter than this, so a breath between phrases is not the end of a turn. */
const TURN_HOLD_SECONDS = 0.45;

export type SpeechFrame = {
  /** How far the mouth is open, 0–1, already smoothed. */
  open: number;
  /** Someone is talking (holds across short breaths). */
  talking: boolean;
  /** Seconds since the last sound (0 while sounding). */
  silentFor: number;
  /** A syllable just started: nod or bounce on it. */
  onset: boolean;
  /** A stressed syllable: widen the eyes, raise the brows. */
  emphasis: boolean;
};

const toDb = (rms: number) => 20 * Math.log10(Math.max(rms, 1e-5));

/** Turns a loudness stream (RMS 0–1, sampled every frame) into mouth openness and speech events. */
export class SpeechEnvelope {
  private open = 0;
  private peakDb = START_PEAK_DB;
  private quietFor = Infinity;
  private history: { at: number; db: number }[] = [];
  private time = 0;
  private lastOnset = -Infinity;
  private onsets = 0;

  step(rms: number, dt: number): SpeechFrame {
    this.time += dt;
    const db = toDb(rms);
    // The peak follows loud speech up at once and drifts back down slowly, so a quiet voice still opens the mouth.
    this.peakDb = Math.max(db, this.peakDb - 3 * dt, START_PEAK_DB);
    const level = Math.min(1, Math.max(0, (db - FLOOR_DB) / (this.peakDb - FLOOR_DB)));
    const sounding = level > 0.05;
    this.quietFor = sounding ? 0 : this.quietFor + dt;

    const paused = this.quietFor > PAUSE_SECONDS;
    const target = sounding ? level ** 0.6 : 0;
    // Once the pause is certain, close at attack speed: a lips-together mouth, not a slowly sagging jaw.
    const tau = target > this.open || paused ? ATTACK_SECONDS : RELEASE_SECONDS;
    this.open += (target - this.open) * (1 - Math.exp(-dt / tau));

    const onset = this.detectOnset(db);
    return {
      open: this.open,
      talking: this.quietFor < TURN_HOLD_SECONDS,
      silentFor: this.quietFor,
      onset,
      emphasis: onset && this.onsets % EMPHASIS_EVERY === 0,
    };
  }

  private detectOnset(db: number): boolean {
    this.history = [...this.history.filter((h) => this.time - h.at <= ONSET_WINDOW), { at: this.time, db }];
    const oldest = this.history[0]?.db ?? db;
    const rose = db - oldest >= ONSET_RISE_DB && db > FLOOR_DB + 10;
    if (!rose || this.time - this.lastOnset < ONSET_COOLDOWN) return false;
    this.lastOnset = this.time;
    this.onsets += 1;
    return true;
  }
}

/** The voice's own average brightness follows it this slowly, so the shape is relative to how this voice sounds. */
const MEAN_SECONDS = 2;
/** This far above or below the average (in octaves) is a fully wide or fully round mouth. */
const SPREAD_OCTAVES = 0.5;
/** How quickly the lips follow from one vowel to the next. */
const SHAPE_SECONDS = 0.05;

/**
 * The shape of the lips from how bright the voice sounds (its spectral centroid, in Hz): −1 round ("oo", "o"),
 * +1 wide ("ee", "s"), 0 in between or when quiet. Back vowels put their energy low and front vowels and hissing
 * high, so brightness tells them apart without recognising speech (a cheap stand-in for visemes;
 * docs/research/character-call-ux.md). Relative to the voice's own average, so a low or high voice both use the
 * whole range.
 */
export class VowelShape {
  private meanOctave: number | undefined;
  private shape = 0;

  step(hz: number, talking: boolean, dt: number): number {
    let target = 0;
    if (talking && hz > 0) {
      const octave = Math.log2(hz);
      this.meanOctave =
        this.meanOctave === undefined
          ? octave
          : this.meanOctave + (octave - this.meanOctave) * (1 - Math.exp(-dt / MEAN_SECONDS));
      target = Math.min(1, Math.max(-1, (octave - this.meanOctave) / SPREAD_OCTAVES));
    }
    this.shape += (target - this.shape) * (1 - Math.exp(-dt / SHAPE_SECONDS));
    return this.shape;
  }
}

/** Where a call is, from the character's point of view. */
export type CallPhase = "idle" | "listening" | "thinking" | "speaking";

/** Silence after the user spoke, before the character visibly starts thinking (people react within ~200 ms). */
const THINK_AFTER_SECONDS = 0.25;

/**
 * Works out the phase from who is making sound. The character speaking wins; the user speaking is listening; the
 * user going quiet after saying something is the character thinking, until its reply starts.
 */
export class TurnTracker {
  private owesReply = false;

  step(inCall: boolean, user: SpeechFrame, voice: SpeechFrame): CallPhase {
    if (!inCall) {
      this.owesReply = false;
      return "idle";
    }
    if (voice.talking) {
      this.owesReply = false;
      return "speaking";
    }
    if (user.silentFor === 0) this.owesReply = true;
    return this.owesReply && user.silentFor >= THINK_AFTER_SECONDS ? "thinking" : "listening";
  }
}
