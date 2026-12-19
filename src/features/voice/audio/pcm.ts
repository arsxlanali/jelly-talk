/**
 * PCM helpers for the Live API: the mic is captured at the device rate (usually 48 kHz) as Float32 and sent as
 * 16 kHz 16-bit little-endian PCM; replies arrive as 24 kHz 16-bit little-endian PCM.
 */

export const INPUT_SAMPLE_RATE = 16_000;
export const OUTPUT_SAMPLE_RATE = 24_000;
export const INPUT_MIME_TYPE = `audio/pcm;rate=${INPUT_SAMPLE_RATE}`;

/**
 * Downsamples by averaging each output sample's window of input samples (a box filter), which also removes
 * most content above the new Nyquist frequency. Good enough for speech; handles non-integer ratios (44.1 kHz).
 */
export function downsample(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (toRate > fromRate) throw new Error(`Cannot upsample from ${fromRate} to ${toRate}`);
  if (toRate === fromRate) return input;
  const ratio = fromRate / toRate;
  const output = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < output.length; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(Math.floor((i + 1) * ratio), input.length);
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j] ?? 0;
    output[i] = sum / Math.max(end - start, 1);
  }
  return output;
}

/** Float32 samples in [-1, 1] to 16-bit little-endian PCM bytes, clamping anything out of range. */
export function encodePcm16(samples: Float32Array): Uint8Array {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  samples.forEach((sample, i) => {
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  });
  return bytes;
}

/** 16-bit little-endian PCM bytes to Float32 samples in [-1, 1]. A trailing odd byte is ignored. */
export function decodePcm16(bytes: Uint8Array): Float32Array<ArrayBuffer> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const samples = new Float32Array(Math.floor(bytes.byteLength / 2));
  for (let i = 0; i < samples.length; i++) {
    const value = view.getInt16(i * 2, true);
    samples[i] = value < 0 ? value / 0x8000 : value / 0x7fff;
  }
  return samples;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

/** Root-mean-square level of a frame, 0 (silence) to 1 (full scale). Drives speech detection and the jelly mouth. */
export function rms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  return Math.sqrt(sum / samples.length);
}
