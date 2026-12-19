let context: AudioContext | undefined;

/**
 * A short rising "boop" when a character is poked, synthesised (no audio files). The AudioContext is created on the
 * first poke, which is a user gesture, so browsers allow it to play. Pitch varies a little so repeats feel alive.
 */
export function playBoop(pitch: number): void {
  context ??= new AudioContext();
  const now = context.currentTime;
  const base = 420 * pitch * (0.92 + Math.random() * 0.16);
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(base, now);
  oscillator.frequency.exponentialRampToValueAtTime(base * 1.8, now + 0.09);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.07, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.18);
}
