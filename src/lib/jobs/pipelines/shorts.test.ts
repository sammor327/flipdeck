// sliceCaptions re-bases word tokens onto a clip's own timeline; off-by-one
// here means captions drift against the cut. Overlap inclusion and clamping
// at both edges are the load-bearing behaviors.

import { describe, expect, it } from "vitest";
import type { Caption } from "@remotion/captions";
import { sliceCaptions } from "./shorts";

const cap = (text: string, startMs: number, endMs: number): Caption => ({
  text,
  startMs,
  endMs,
  timestampMs: startMs,
  confidence: 1,
});

describe("sliceCaptions", () => {
  const captions = [
    cap("before", 0, 900),
    cap("straddle-in", 900, 1200),
    cap("inside", 1300, 1800),
    cap("straddle-out", 1900, 2400),
    cap("after", 2500, 3000),
  ];

  it("keeps only tokens overlapping the window, re-based to zero", () => {
    const out = sliceCaptions(captions, 1000, 2000);
    expect(out.map((c) => c.text)).toEqual(["straddle-in", "inside", "straddle-out"]);
    expect(out[1]).toMatchObject({ startMs: 300, endMs: 800 });
  });

  it("clamps straddling tokens to the window edges", () => {
    const out = sliceCaptions(captions, 1000, 2000);
    expect(out[0].startMs).toBe(0); // 900 → clamped to window start
    expect(out[2].endMs).toBe(1000); // 2400 → clamped to window end
  });

  it("returns nothing when the window has no speech", () => {
    expect(sliceCaptions(captions, 5000, 6000)).toEqual([]);
  });
});
