// The AI-result schemas are the contract the headless Claude steps retry
// against — the refinements (segment length bounds) are what keep a bad pick
// from reaching ffmpeg.

import { describe, expect, it } from "vitest";
import { PackagingResultSchema, ShortsSegmentsSchema } from "./types";

describe("ShortsSegmentsSchema", () => {
  const seg = (startSec: number, endSec: number) => ({
    startSec,
    endSec,
    title: "a title",
    hook: "a hook",
  });

  it("accepts 15–90s segments", () => {
    expect(ShortsSegmentsSchema.safeParse({ segments: [seg(10, 55)] }).success).toBe(true);
  });

  it("rejects segments that are too short or too long", () => {
    expect(ShortsSegmentsSchema.safeParse({ segments: [seg(10, 20)] }).success).toBe(false);
    expect(ShortsSegmentsSchema.safeParse({ segments: [seg(10, 110)] }).success).toBe(false);
  });

  it("rejects an empty segment list", () => {
    expect(ShortsSegmentsSchema.safeParse({ segments: [] }).success).toBe(false);
  });
});

describe("PackagingResultSchema", () => {
  it("accepts a complete result and rejects a chapterless one", () => {
    const ok = {
      titles: ["Title one here", "Title two here", "Title three here"],
      thumbnails: [{ concept: "host pointing at a card" }, { concept: "big red arrow on a chart" }],
      description: "d".repeat(120),
      tags: ["riftbound", "tcg", "tes", "deck", "guide"],
      chapters: [
        { time: "0:00", label: "Intro" },
        { time: "12:34", label: "The deck" },
      ],
      pinnedComment: "What would you cut?",
    };
    expect(PackagingResultSchema.safeParse(ok).success).toBe(true);
    expect(PackagingResultSchema.safeParse({ ...ok, chapters: [{ time: "0:00", label: "x" }] }).success).toBe(false);
    expect(
      PackagingResultSchema.safeParse({ ...ok, chapters: [{ time: "bad", label: "x" }, { time: "0:00", label: "y" }] })
        .success
    ).toBe(false);
  });
});
