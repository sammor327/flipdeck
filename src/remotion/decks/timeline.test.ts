import { describe, expect, it } from "vitest";
import {
  BEAT_OVERLAP,
  BEATS,
  beatFrames,
  beatStart,
  CAROUSEL_FRAMES,
  CAROUSEL_H,
  CAROUSEL_W,
  SETTLED_FRAME,
  sequenceWindow,
  SHORT_FPS,
  SHORT_SECONDS,
  SLIDES,
  shortFrames,
} from "./timeline";

describe("deck short timeline", () => {
  it("is exactly the sixty seconds the format promises", () => {
    expect(shortFrames()).toBe(SHORT_SECONDS * SHORT_FPS);
  });

  it("lays beats end to end with no gap or overlap", () => {
    let cursor = 0;
    BEATS.forEach((beat, i) => {
      expect(beatStart(i)).toBe(cursor);
      cursor += beatFrames(beat);
    });
    expect(cursor).toBe(shortFrames());
  });

  it("gives every beat enough time to be read", () => {
    for (const beat of BEATS) expect(beat.seconds).toBeGreaterThanOrEqual(5);
  });

  it("ends on the outro rather than a results claim", () => {
    expect(BEATS.at(-1)?.id).toBe("outro");
  });

  it("covers the four key cards in order", () => {
    expect(BEATS.filter((b) => b.keyIndex != null).map((b) => b.keyIndex)).toEqual([0, 1, 2, 3]);
  });
});

describe("sequenceWindow", () => {
  it("opens the first beat on frame zero with nothing to cross-fade from", () => {
    expect(sequenceWindow(0).from).toBe(0);
    expect(sequenceWindow(0).durationInFrames).toBe(beatFrames(BEATS[0]));
  });

  it("overlaps every later beat with the one before it, so no boundary goes black", () => {
    for (let i = 1; i < BEATS.length; i += 1) {
      const prev = sequenceWindow(i - 1);
      const win = sequenceWindow(i);
      expect(win.from).toBe(beatStart(i) - BEAT_OVERLAP);
      expect(win.from).toBeLessThan(prev.from + prev.durationInFrames);
    }
  });

  it("still ends each beat on its nominal frame, so the piece stays 60 seconds", () => {
    BEATS.forEach((beat, i) => {
      const win = sequenceWindow(i);
      expect(win.from + win.durationInFrames).toBe(beatStart(i) + beatFrames(beat));
    });
    const last = sequenceWindow(BEATS.length - 1);
    expect(last.from + last.durationInFrames).toBe(shortFrames());
  });
});

describe("carousel", () => {
  it("is Instagram's 4:5 portrait", () => {
    expect(CAROUSEL_W / CAROUSEL_H).toBeCloseTo(0.8);
  });

  it("samples stills after everything has settled", () => {
    expect(SETTLED_FRAME).toBeLessThan(CAROUSEL_FRAMES);
    expect(SETTLED_FRAME).toBeGreaterThanOrEqual(SHORT_FPS);
  });

  it("fits inside Instagram's 20-slide limit, opens on the hook and ends on the call to action", () => {
    expect(SLIDES.length).toBeLessThanOrEqual(20);
    expect(SLIDES[0]).toBe("cover");
    expect(SLIDES.at(-1)).toBe("tips");
  });

  it("teaches the legend before the list it appears in", () => {
    expect(SLIDES.indexOf("legend")).toBeLessThan(SLIDES.indexOf("list"));
    expect(SLIDES.indexOf("plan")).toBeLessThan(SLIDES.indexOf("list"));
  });

  it("carries no competitive-performance slide", () => {
    for (const slide of SLIDES) expect(slide).not.toMatch(/proof|win|meta|conversion/);
  });

  it("has no duplicate slide ids", () => {
    expect(new Set(SLIDES).size).toBe(SLIDES.length);
  });
});
