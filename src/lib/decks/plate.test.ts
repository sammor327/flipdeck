import { spring } from "remotion";
import { describe, expect, it } from "vitest";
import {
  CHAMPION_W,
  FIT_SLACK,
  fitScale,
  gridColumns,
  MARGIN,
  PILL_FONT,
  PILL_MIN_FONT,
  PILL_NAME_W,
  PILL_W,
  pillNameScale,
  PLATE_FPS,
  PLATE_H,
  PLATE_SETTLE_FRAMES,
  PLATE_W,
  plateIntroDelays,
  plateIntroFrames,
  RAIL_W,
  RUNE_GAP,
  RUNE_ICON,
  RUNE_MIN_SCALE,
  RUNES_GAP,
  runeNeed,
  runeRoom,
  runeScale,
  sideboardSlots,
  SLOT_GAP,
  SLOT_W,
  STRIP_GAP,
  STRIP_H,
  STRIP_TOP,
  STRIP_W,
} from "./plate";

describe("gridColumns", () => {
  it("keeps the designed six columns up to 18 distinct names", () => {
    expect(gridColumns(1)).toBe(6);
    expect(gridColumns(15)).toBe(6);
    expect(gridColumns(18)).toBe(6);
  });

  it("adds columns instead of clipping longer decks", () => {
    expect(gridColumns(19)).toBe(7);
    expect(gridColumns(21)).toBe(7);
    expect(gridColumns(22)).toBe(8);
    expect(gridColumns(24)).toBe(8);
  });
});

describe("sideboardSlots", () => {
  it("shows the designed ten-slot rack even when emptier", () => {
    expect(sideboardSlots(0)).toBe(10);
    expect(sideboardSlots(5)).toBe(10);
  });

  it("grows for an oversized sideboard", () => {
    expect(sideboardSlots(12)).toBe(12);
  });
});

describe("plate build-in timing", () => {
  // Exactly the progress call Plate.tsx makes for each element.
  const progress = (frame: number, delay: number) =>
    spring({ frame: frame - delay, fps: PLATE_FPS, config: { damping: 200 } });

  it("matches the critically damped closed form the settle time assumes", () => {
    const t = PLATE_SETTLE_FRAMES / PLATE_FPS;
    expect(progress(PLATE_SETTLE_FRAMES, 0)).toBeCloseTo(1 - Math.exp(-10 * t) * (1 + 10 * t), 12);
    expect(progress(PLATE_SETTLE_FRAMES, 0)).toBeGreaterThan(0.9995);
  });

  it.each([15, 25, 30, 40])("settles the last rune by the final frame with %i names", (names) => {
    const d = plateIntroDelays(names, 2);
    const finalFrame = plateIntroFrames(names, 2) - 1;
    expect(progress(finalFrame, d.runes[1])).toBeGreaterThan(0.999);
    for (const delay of [d.legend, d.strip, ...d.cards, ...d.runes]) {
      expect(progress(finalFrame, delay)).toBeGreaterThan(0.999);
    }
  });

  it("outlasts the old fixed 90 frames once the runes start late", () => {
    // 30 names put the second rune's start at frame 90: the old 90-frame
    // window held frame 89, where that rune hadn't appeared at all.
    expect(plateIntroDelays(30, 2).runes[1]).toBe(90);
    expect(plateIntroFrames(30, 2)).toBeGreaterThan(90 + PLATE_SETTLE_FRAMES);
  });

  it("stays well-defined for an empty deck", () => {
    expect(plateIntroFrames(0, 0)).toBe(plateIntroDelays(0, 0).strip + PLATE_SETTLE_FRAMES + 1);
  });
});

describe("plate geometry", () => {
  it("matches the reference canvas", () => {
    expect(PLATE_W).toBe(1920);
    expect(PLATE_H).toBe(1080);
    expect(STRIP_W).toBe(1856);
    expect(STRIP_H).toBe(156);
    expect(STRIP_TOP + STRIP_H + MARGIN).toBe(PLATE_H);
    expect(PILL_NAME_W).toBe(236);
  });
});

describe("strip fitting", () => {
  // A bold digit at 78px is about 45 design pixels wide in the TES face.
  const digits = (n: number) => String(n).length * 45;

  it("leaves the rune counts what the fixed items do not take", () => {
    // rails, pills, champion and five gaps; the spacer collapses to nothing.
    expect(runeRoom(false)).toBe(STRIP_W - (RAIL_W + PILL_W + RAIL_W + CHAMPION_W) - 5 * STRIP_GAP);
    expect(runeRoom(false)).toBe(1310);
    // plus the sideboard rail, the ten-slot rack and three more gaps.
    expect(runeRoom(true, 5)).toBe(258);
    expect(runeRoom(true, 0)).toBe(runeRoom(true, 10));
    // every extra slot costs a card and a gap.
    expect(runeRoom(true, 12)).toBe(258 - 2 * (SLOT_W + SLOT_GAP));
  });

  it("keeps every split at full size without the rack", () => {
    for (const split of [[6, 6], [7, 5], [12], [10, 2], [4, 4, 4]]) {
      expect(runeScale(split.map(digits), runeRoom(false))).toBe(1);
    }
  });

  it("shrinks a two-digit split beside the rack, and a third domain more", () => {
    const room = runeRoom(true, 5);
    const twelve = runeScale([digits(12)], room);
    const even = runeScale([6, 6].map(digits), room);
    const tenTwo = runeScale([10, 2].map(digits), room);
    const three = runeScale([4, 4, 4].map(digits), room);
    expect(twelve).toBe(1);
    expect(even).toBeGreaterThan(0.95);
    expect(even).toBeLessThanOrEqual(1);
    expect(tenTwo).toBeLessThan(even);
    expect(tenTwo).toBeGreaterThan(0.75);
    expect(three).toBeLessThan(tenTwo);
    expect(three).toBeGreaterThan(0.55);
    // 11/1 is as wide as 10/2: the fit is about digits, not values.
    expect(runeScale([11, 1].map(digits), room)).toBe(tenTwo);
  });

  it("adds up the block from icons, gaps and the measured counts", () => {
    expect(runeNeed([])).toBe(0);
    expect(runeNeed([45])).toBe(RUNE_ICON + RUNE_GAP + 45);
    expect(runeNeed([90, 45])).toBe(2 * (RUNE_ICON + RUNE_GAP) + 135 + RUNES_GAP);
  });

  it("lands the shrunken block inside the room, never below the floor", () => {
    const room = runeRoom(true, 5);
    for (const split of [[10, 2], [4, 4, 4], [6, 6]]) {
      const widths = split.map(digits);
      const s = runeScale(widths, room);
      expect(runeNeed(widths) * s).toBeLessThanOrEqual(room);
    }
    expect(runeScale([4, 4, 4].map(digits), runeRoom(true, 14))).toBe(RUNE_MIN_SCALE);
    expect(runeScale([], 0)).toBe(1);
  });

  it("shrinks a battlefield name to its run, then stops at the floor", () => {
    expect(pillNameScale(200)).toBe(1);
    expect(pillNameScale(230)).toBe(1);
    const long = pillNameScale(364); // "HEISHO, SHELL OF THE WORLD"
    expect(long).toBeLessThan(1);
    expect(long * 364).toBeLessThanOrEqual(PILL_NAME_W);
    expect(long * PILL_FONT).toBeGreaterThanOrEqual(PILL_MIN_FONT);
    expect(pillNameScale(2000) * PILL_FONT).toBe(PILL_MIN_FONT);
    // A gauge that could not measure reports 0: the designed size stands.
    expect(pillNameScale(0)).toBe(1);
  });

  it("fits with slack, so a near miss still lands inside", () => {
    expect(FIT_SLACK).toBeCloseTo(1.02);
    expect(fitScale(100, 102, 0)).toBe(1);
    expect(fitScale(100, 101, 0)).toBeLessThan(1);
    expect(fitScale(200, 100, 0) * 200 * FIT_SLACK).toBeCloseTo(100, 9);
    expect(fitScale(200, 10, 0.4)).toBe(0.4);
  });
});
