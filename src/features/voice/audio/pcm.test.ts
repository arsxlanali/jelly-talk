import { describe, expect, it } from "vitest";
import { base64ToBytes, bytesToBase64, decodePcm16, downsample, encodePcm16, rms } from "./pcm";

describe("downsample", () => {
  it("averages each window for an integer ratio (48 kHz to 16 kHz)", () => {
    const input = Float32Array.from([0.3, 0.3, 0.3, -0.6, -0.6, -0.6]);
    expect(Array.from(downsample(input, 48_000, 16_000))).toEqual([
      expect.closeTo(0.3, 5),
      expect.closeTo(-0.6, 5),
    ]);
  });

  it("produces the right length for a non-integer ratio (44.1 kHz)", () => {
    expect(downsample(new Float32Array(4410), 44_100, 16_000)).toHaveLength(1600);
  });

  it("returns the input untouched when the rates match, and refuses to upsample", () => {
    const input = new Float32Array(8);
    expect(downsample(input, 16_000, 16_000)).toBe(input);
    expect(() => downsample(input, 16_000, 24_000)).toThrow(/upsample/);
  });
});

describe("encodePcm16 / decodePcm16", () => {
  it("writes little-endian 16-bit samples and clamps out-of-range input", () => {
    const bytes = encodePcm16(Float32Array.from([1, -1, 2, 0]));
    const view = new DataView(bytes.buffer);
    expect([0, 2, 4, 6].map((offset) => view.getInt16(offset, true))).toEqual([32767, -32768, 32767, 0]);
  });

  it("round-trips within 16-bit precision", () => {
    const samples = Float32Array.from([0.5, -0.25, 0.001, -0.999]);
    const decoded = decodePcm16(encodePcm16(samples));
    decoded.forEach((value, i) => expect(value).toBeCloseTo(samples[i] ?? NaN, 3));
  });

  it("decodes from a view into a larger buffer (base64 output is not always aligned)", () => {
    const backing = new Uint8Array([9, 0x00, 0x40, 9]);
    expect(decodePcm16(backing.subarray(1, 3))[0]).toBeCloseTo(0.5, 3);
  });
});

describe("base64", () => {
  it("round-trips arbitrary bytes", () => {
    const bytes = Uint8Array.from([0, 1, 127, 128, 255]);
    expect(Array.from(base64ToBytes(bytesToBase64(bytes)))).toEqual(Array.from(bytes));
  });
});

describe("rms", () => {
  it("is 0 for silence and an empty frame, and the amplitude for a square wave", () => {
    expect(rms(new Float32Array(0))).toBe(0);
    expect(rms(new Float32Array(4))).toBe(0);
    expect(rms(Float32Array.from([0.5, -0.5, 0.5, -0.5]))).toBeCloseTo(0.5, 6);
  });
});
