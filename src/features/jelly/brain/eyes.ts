type Range = readonly [min: number, max: number];
type Point = { x: number; y: number };

const BLINK_SECONDS = 0.11;
/** Gap inside a double blink, and how often a blink is a double. */
const DOUBLE_GAP = 0.16;
const DOUBLE_CHANCE = 0.2;
/** A blink asked for by the conversation (end of a phrase, a big glance) is skipped if one just happened. */
const MIN_GAP = 0.8;

/**
 * When the eyes are shut. Random gaps from the character's range, sometimes a quick double, and blinks on request
 * at moments people blink in conversation (the end of the other person's phrase, a change of gaze).
 */
export class Blinker {
  private closedUntil = 0;
  private lastBlink = -Infinity;
  private next: number;
  private queuedDouble: number | undefined;

  constructor(
    private readonly every: Range,
    private readonly random: () => number,
  ) {
    this.next = this.gap();
  }

  /** Blink now unless one just happened. */
  request(time: number): void {
    if (time - this.lastBlink >= MIN_GAP) this.next = Math.min(this.next, time);
  }

  /** True while the eyes should be closed at `time`. */
  closed(time: number): boolean {
    if (this.queuedDouble !== undefined && time >= this.queuedDouble) {
      this.shut(time);
      this.queuedDouble = undefined;
    } else if (time >= this.next) {
      this.shut(time);
      if (this.random() < DOUBLE_CHANCE) this.queuedDouble = time + BLINK_SECONDS + DOUBLE_GAP;
      this.next = time + this.gap();
    }
    return time < this.closedUntil;
  }

  private shut(time: number): void {
    this.closedUntil = time + BLINK_SECONDS;
    this.lastBlink = time;
  }

  private gap(): number {
    const [min, max] = this.every;
    return min + this.random() * (max - min);
  }
}

/** Tiny gaze jumps every 0.5–2 s: still eyes read as dead, even when the character is looking straight at you. */
export class Saccades {
  private offset: Point = { x: 0, y: 0 };
  private next = 0;

  constructor(private readonly random: () => number) {}

  step(time: number): Point {
    if (time >= this.next) {
      this.offset = { x: (this.random() - 0.5) * 0.12, y: (this.random() - 0.5) * 0.08 };
      this.next = time + 0.5 + this.random() * 1.5;
    }
    return this.offset;
  }
}
