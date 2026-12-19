import { downsample, encodePcm16, INPUT_SAMPLE_RATE } from "./pcm";

export type MicCapture = { stop: () => void };

/**
 * Starts the mic and calls `onChunk` with ~40 ms chunks of 16 kHz PCM16. The AudioContext runs at the device rate;
 * we downsample ourselves because connecting a mic to a context at another rate throws in Firefox.
 * Rejects with the browser's DOMException (NotAllowedError when the user blocks the mic).
 */
export async function startMicCapture(
  context: AudioContext,
  onChunk: (pcm: Uint8Array) => void,
): Promise<MicCapture> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  await context.audioWorklet.addModule("/audio/capture-processor.js");

  const source = context.createMediaStreamSource(stream);
  const worklet = new AudioWorkletNode(context, "capture-processor");
  // A worklet only runs while the graph pulls on it, so route it to the output through a muted gain node.
  const mute = context.createGain();
  mute.gain.value = 0;
  source.connect(worklet).connect(mute).connect(context.destination);

  worklet.port.onmessage = (event: MessageEvent<Float32Array>) => {
    onChunk(encodePcm16(downsample(event.data, context.sampleRate, INPUT_SAMPLE_RATE)));
  };

  return {
    stop: () => {
      worklet.port.onmessage = null;
      source.disconnect();
      worklet.disconnect();
      mute.disconnect();
      stream.getTracks().forEach((track) => track.stop());
    },
  };
}
