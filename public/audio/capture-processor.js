// AudioWorklet that batches mono mic samples and posts them to the main thread.
// Deliberately dumb: resampling and PCM encoding live in src/features/voice/audio/pcm.ts, where they are tested.
// Served as a static file because AudioWorklet modules are loaded by URL, outside the app bundle.

const BATCH_SAMPLES = 2048; // ~43 ms at 48 kHz: small enough for low latency, few enough messages.

class CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(BATCH_SAMPLES);
    this.filled = 0;
  }

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    let offset = 0;
    while (offset < channel.length) {
      const count = Math.min(channel.length - offset, BATCH_SAMPLES - this.filled);
      this.buffer.set(channel.subarray(offset, offset + count), this.filled);
      this.filled += count;
      offset += count;
      if (this.filled === BATCH_SAMPLES) {
        this.port.postMessage(this.buffer.slice(0));
        this.filled = 0;
      }
    }
    return true;
  }
}

registerProcessor("capture-processor", CaptureProcessor);
