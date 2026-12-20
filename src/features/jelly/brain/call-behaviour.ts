import { SpeechEnvelope, TurnTracker, VowelShape, type CallPhase, type SpeechFrame } from "./talk";

type Point = { x: number; y: number };

/** What the call asks of the body this frame. Impulses are spring velocity kicks, so they add to whatever it does. */
export type CallBeat = {
  phase: CallPhase;
  /** Mouth openness from the character's own voice, 0–1. */
  mouthOpen: number;
  /** The lips' shape from the voice's brightness: −1 round, +1 wide. */
  mouthShape: number;
  /** Kick to the lean spring: a nod. */
  nod: number;
  /** Added to the head's tilt: the side it leans to this phrase, or a slow "hmm" sway while thinking. */
  tilt: number;
  /** Kick to the squash spring: positive stretches up (an inhale, a stressed syllable). */
  stretch: number;
  /** Kick to the hop spring: a little jump on the most stressed words. */
  hop: number;
  /** Added to how wide the eyes are, for stressed words. */
  eyeBoost: number;
  /** Blink at this moment (end of the user's phrase, starting to think). */
  blink: boolean;
  /** Where to look, when the call decides (at the user, or briefly away while talking). */
  gaze?: Point;
  /** Nobody has spoken for a long while: the character deflates. */
  lonely: boolean;
  /** Kick to the hop and the brows: "hello? still there?" after a lonely spell. */
  nudge: number;
};

/** The user's phrase has ended once they have been quiet this long: listeners blink here. */
const PHRASE_END_SECONDS = 0.2;
/**
 * Listeners nod about 7 times a minute, mostly where the speaker pauses (Novick, docs/research/character-call-ux.md),
 * so most nods land at the end of the user's phrases and only a few on their syllables.
 */
const PHRASE_NOD_CHANCE = 0.75;
const LISTEN_NOD_COOLDOWN = 2.4;
/** A gap in its own speech this long starts a new phrase, and the head tips to the other side. */
const PHRASE_GAP_SECONDS = 0.25;
const PHRASE_TILT = 0.09;
/** Thinking sways the head slowly from side to side: "hmm". */
const HMM_TILT = 0.1;
const HMM_SECONDS = 2.2;
/** At the start of a reply, people often look away for a moment before meeting your eyes again. */
const LOOK_AWAY_CHANCE = 0.4;
const LOOK_AWAY_SECONDS: readonly [number, number] = [1, 1.6];
const EMPHASIS_SECONDS = 0.4;
/** Silence on both sides this long and the character sags; a little later it nudges the user, then again. */
const LONELY_AFTER_SECONDS = 8;
const NUDGE_AFTER_SECONDS = 11;
const NUDGE_EVERY_SECONDS = 6;

/**
 * How a character behaves in a call: listening with small nods, thinking as soon as you stop, talking with its
 * mouth, head and eyes on the rhythm of its own voice. Timings come from conversation research summarised in
 * docs/research/character-call-ux.md; `energy` scales every movement for the character's personality.
 */
export class CallBehaviour {
  private readonly voice = new SpeechEnvelope();
  private readonly vowel = new VowelShape();
  private readonly user = new SpeechEnvelope();
  private readonly turns = new TurnTracker();
  private phase: CallPhase = "idle";
  private time = 0;
  private lastNod = -Infinity;
  private userWasSilentFor = Infinity;
  private voiceWasSilentFor = Infinity;
  private phraseSide = 1;
  private emphasisUntil = 0;
  private lookAway: (Point & { until: number }) | undefined;
  private nextNudge = NUDGE_AFTER_SECONDS;
  /** Seconds since anyone spoke in this call (counted from the call's start, not from page load). */
  private quietFor = 0;

  constructor(
    private readonly energy: number,
    private readonly random: () => number,
  ) {}

  step(dt: number, inCall: boolean, voiceSound: { rms: number; hz: number }, userRms: number): CallBeat {
    this.time += dt;
    const voice = this.voice.step(voiceSound.rms, dt);
    const mouthShape = this.vowel.step(voiceSound.hz, voice.open > 0.05, dt);
    const user = this.user.step(userRms, dt);
    const phase = this.turns.step(inCall, user, voice);
    const entered = phase !== this.phase ? phase : undefined;
    this.phase = phase;

    const beat: CallBeat = {
      phase,
      mouthOpen: voice.open,
      mouthShape,
      nod: 0,
      tilt: 0,
      stretch: 0,
      hop: 0,
      eyeBoost: 0,
      blink: false,
      lonely: false,
      nudge: 0,
    };
    if (entered === "thinking") Object.assign(beat, { stretch: 1.3 * this.energy, blink: true });
    if (entered === "speaking") this.maybeLookAway();
    if (phase === "speaking") this.speak(beat, voice);
    if (phase === "thinking") beat.tilt = Math.sin((this.time * 2 * Math.PI) / HMM_SECONDS) * HMM_TILT;
    if (phase === "listening") this.listen(beat, user.onset, user.silentFor);
    const anyoneTalking = user.silentFor === 0 || voice.silentFor === 0;
    this.quietFor = !inCall || anyoneTalking ? 0 : this.quietFor + dt;
    this.missTheUser(beat);
    this.userWasSilentFor = user.silentFor;
    this.voiceWasSilentFor = voice.silentFor;

    beat.eyeBoost = this.time < this.emphasisUntil ? 0.3 : 0;
    beat.gaze = this.gaze(inCall, phase);
    return beat;
  }

  /** Its own speech: a new phrase tips the head to the other side; syllables nod and stretch, stressed ones hop. */
  private speak(beat: CallBeat, voice: SpeechFrame): void {
    if (voice.onset && this.voiceWasSilentFor >= PHRASE_GAP_SECONDS) this.phraseSide *= -1;
    beat.tilt = this.phraseSide * PHRASE_TILT * this.energy;
    if (!voice.onset) return;
    beat.nod = 0.8 * this.energy;
    beat.stretch = 1.1 * this.energy;
    if (voice.emphasis) {
      this.emphasisUntil = this.time + EMPHASIS_SECONDS;
      beat.hop = 0.55 * this.energy;
    }
  }

  private listen(beat: CallBeat, onset: boolean, silentFor: number): void {
    const phraseEnded = this.userWasSilentFor < PHRASE_END_SECONDS && silentFor >= PHRASE_END_SECONDS;
    if (phraseEnded) {
      beat.blink = true;
      if (this.random() < PHRASE_NOD_CHANCE) this.nod(beat, 1.2);
    } else if (onset && this.time - this.lastNod >= LISTEN_NOD_COOLDOWN) {
      this.nod(beat, 0.6);
    }
  }

  private nod(beat: CallBeat, strength: number): void {
    beat.nod = strength * this.energy;
    this.lastNod = this.time;
  }

  /** A long silence deflates the character; every so often it perks up to nudge the user, then sags again. */
  private missTheUser(beat: CallBeat): void {
    const { quietFor } = this;
    if (quietFor < LONELY_AFTER_SECONDS) {
      this.nextNudge = NUDGE_AFTER_SECONDS;
      return;
    }
    beat.lonely = true;
    if (quietFor < this.nextNudge) return;
    beat.nudge = this.energy;
    this.nextNudge += NUDGE_EVERY_SECONDS;
  }

  private maybeLookAway(): void {
    if (this.random() >= LOOK_AWAY_CHANCE) return;
    const [min, max] = LOOK_AWAY_SECONDS;
    this.lookAway = {
      x: this.random() < 0.5 ? -0.5 : 0.5,
      y: 0.25,
      until: this.time + min + this.random() * (max - min),
    };
  }

  /** In a call the character looks at the user (straight out), apart from a glance away while it starts talking. */
  private gaze(inCall: boolean, phase: CallPhase): Point | undefined {
    if (!inCall || phase === "thinking") return undefined;
    if (this.lookAway && this.time < this.lookAway.until && phase === "speaking") return this.lookAway;
    return { x: 0, y: 0 };
  }
}
