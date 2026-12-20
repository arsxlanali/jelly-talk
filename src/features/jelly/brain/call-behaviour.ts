import { SpeechEnvelope, TurnTracker, VowelShape, type CallPhase } from "./talk";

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
/** Small listener nods follow the user's syllables, but not every one. */
const LISTEN_NOD_COOLDOWN = 0.7;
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
      stretch: 0,
      hop: 0,
      eyeBoost: 0,
      blink: false,
      lonely: false,
      nudge: 0,
    };
    if (entered === "thinking") Object.assign(beat, { stretch: 1.3 * this.energy, blink: true });
    if (entered === "speaking") this.maybeLookAway();
    if (phase === "speaking" && voice.onset) {
      beat.nod = 0.8 * this.energy;
      beat.stretch = 1.1 * this.energy;
      if (voice.emphasis) {
        this.emphasisUntil = this.time + EMPHASIS_SECONDS;
        beat.hop = 0.55 * this.energy;
      }
    }
    if (phase === "listening") this.listen(beat, user.onset, user.silentFor);
    const anyoneTalking = user.silentFor === 0 || voice.silentFor === 0;
    this.quietFor = !inCall || anyoneTalking ? 0 : this.quietFor + dt;
    this.missTheUser(beat);
    this.userWasSilentFor = user.silentFor;

    beat.eyeBoost = this.time < this.emphasisUntil ? 0.3 : 0;
    beat.gaze = this.gaze(inCall, phase);
    return beat;
  }

  private listen(beat: CallBeat, onset: boolean, silentFor: number): void {
    if (onset && this.time - this.lastNod >= LISTEN_NOD_COOLDOWN) {
      beat.nod = 0.9 * this.energy;
      this.lastNod = this.time;
    }
    if (this.userWasSilentFor < PHRASE_END_SECONDS && silentFor >= PHRASE_END_SECONDS) beat.blink = true;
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
