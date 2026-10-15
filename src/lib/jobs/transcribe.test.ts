// The [mm:ss]-marked transcript format is a contract with the Claude prompts
// (segment picking converts markers back to seconds), so the line-chunking
// and timestamp math get pinned here.

import { describe, expect, it } from "vitest";
import type { Caption } from "@remotion/captions";
import { captionsToMarkedText, fmtMs } from "./transcribe";

const cap = (text: string, startMs: number, endMs: number): Caption => ({
  text,
  startMs,
  endMs,
  timestampMs: (startMs + endMs) / 2,
  confidence: 1,
});

describe("fmtMs", () => {
  it("formats minutes:seconds with zero-padded seconds", () => {
    expect(fmtMs(0)).toBe("0:00");
    expect(fmtMs(65_000)).toBe("1:05");
    expect(fmtMs(600_000)).toBe("10:00");
  });
});

describe("captionsToMarkedText", () => {
  it("starts a new line after ~8s of speech", () => {
    const captions = [
      cap("Hello", 0, 500),
      cap(" world", 500, 1000),
      cap(" again", 9000, 9500), // > 8s after the line started → flushes
      cap(" more", 9500, 10000),
    ];
    const text = captionsToMarkedText(captions);
    const lines = text.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe("[0:00] Hello world again");
    expect(lines[1]).toBe("[0:09] more");
  });

  it("emits nothing for silence", () => {
    expect(captionsToMarkedText([])).toBe("");
  });
});
