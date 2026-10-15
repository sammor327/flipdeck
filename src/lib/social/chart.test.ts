import { describe, expect, it } from "vitest";
import { areaPath, buildChart, dailyCloses, downsample, linePath, moveOverDays, tickDate, weeklyAverageMovePct, type SeriesPoint } from "./chart";

const DAY = 24 * 3600 * 1000;
const T0 = new Date(2026, 6, 3, 12).getTime(); // Jul 3 local
const UTC_DAY0 = Date.UTC(2026, 5, 1, 12); // June 1, noon UTC (stable day boundaries)

function utcSeries(prices: number[]): SeriesPoint[] {
  return prices.map((p, i) => ({ t: UTC_DAY0 + i * DAY, p }));
}

function series(prices: number[]): SeriesPoint[] {
  return prices.map((p, i) => ({ t: T0 + i * DAY, p }));
}

const BOX = { x: 100, y: 50, w: 600, h: 100 };

describe("buildChart", () => {
  it("returns null when there is nothing to chart", () => {
    expect(buildChart([], BOX)).toBeNull();
    expect(buildChart(series([5]), BOX)).toBeNull();
  });

  it("maps time to x and price to y (higher price = higher on canvas)", () => {
    const c = buildChart(series([10, 11, 12]), BOX)!;
    expect(c.line[0].x).toBe(BOX.x);
    expect(c.line[c.line.length - 1].x).toBe(BOX.x + BOX.w);
    expect(c.line[0].y).toBeGreaterThan(c.line[2].y); // 10 sits lower than 12
    // All within the box.
    for (const p of c.line) {
      expect(p.y).toBeGreaterThanOrEqual(BOX.y);
      expect(p.y).toBeLessThanOrEqual(BOX.y + BOX.h);
    }
  });

  it("labels gridlines with the true min/mid/max prices and ticks with dates", () => {
    const c = buildChart(series([10, 12, 11, 14]), BOX)!;
    expect(c.yTicks.map((t) => t.label)).toEqual(["$10.00", "$12.00", "$14.00"]);
    expect(c.xTicks[0].label).toBe("Jul 3");
    expect(c.xTicks[2].label).toBe("Jul 6");
    expect(c.xTicks.map((t) => t.anchor)).toEqual(["start", "middle", "end"]);
  });

  it("keeps markers bounded and anchored at both endpoints", () => {
    const many = series(Array.from({ length: 200 }, (_, i) => 10 + Math.sin(i / 9)));
    const c = buildChart(many, BOX, { markerCount: 8, maxLinePoints: 100 })!;
    expect(c.markers.length).toBe(8);
    expect(c.line.length).toBe(100);
    expect(c.markers[0].x).toBe(BOX.x);
    expect(c.markers[7].x).toBe(BOX.x + BOX.w);
  });

  it("centers a flat series instead of hugging an edge", () => {
    const c = buildChart(series([5, 5, 5]), BOX)!;
    const mid = BOX.y + BOX.h / 2;
    for (const p of c.line) expect(Math.abs(p.y - mid)).toBeLessThan(1);
    expect(c.yTicks).toHaveLength(1); // single gridline for a flat series
  });
});

describe("downsample", () => {
  it("passes short arrays through and keeps endpoints when sampling", () => {
    expect(downsample([1, 2, 3], 5)).toEqual([1, 2, 3]);
    const out = downsample(Array.from({ length: 1000 }, (_, i) => i), 9);
    expect(out).toHaveLength(9);
    expect(out[0]).toBe(0);
    expect(out[8]).toBe(999);
  });
});

describe("paths", () => {
  it("builds line and closed area paths", () => {
    const pts = [
      { x: 0, y: 10 },
      { x: 50, y: 5 },
    ];
    expect(linePath(pts)).toBe("M0.0,10.0 L50.0,5.0");
    const area = areaPath(pts, { x: 0, y: 0, w: 50, h: 20 });
    expect(area.startsWith("M0.0,10.0")).toBe(true);
    expect(area.endsWith("Z")).toBe(true);
    expect(area).toContain("L50.0,20.0"); // drops to the box floor
  });

  it("tickDate formats compactly", () => {
    expect(tickDate(T0)).toBe("Jul 3");
  });
});

describe("dailyCloses", () => {
  it("keeps one close per UTC day (last write wins) in ascending order", () => {
    const s: SeriesPoint[] = [
      { t: UTC_DAY0, p: 10 },
      { t: UTC_DAY0 + 3600 * 1000, p: 11 }, // same day, later → wins
      { t: UTC_DAY0 + DAY, p: 12 },
    ];
    expect(dailyCloses(s)).toEqual([11, 12]);
  });
});

describe("moveOverDays", () => {
  it("measures latest close vs the close ~N days ago", () => {
    // 29 daily closes: day 0 = 10, day 28 = 20 → +100% over 28 days.
    const prices = Array.from({ length: 29 }, (_, i) => 10 + (10 * i) / 28);
    expect(moveOverDays(utcSeries(prices), 28)).toBeCloseTo(100, 1);
  });

  it("falls back to the oldest close when history is shorter than the window", () => {
    expect(moveOverDays(utcSeries([10, 12]), 28)).toBeCloseTo(20, 5); // only 2 days → 10→12
  });

  it("returns null without at least two closes", () => {
    expect(moveOverDays(utcSeries([10]), 28)).toBeNull();
  });
});

describe("weeklyAverageMovePct", () => {
  it("compares the last-7-day mean to the prior-7-day mean", () => {
    // 14 days: prior week all 10 (mean 10), recent week all 12 (mean 12) → +20%.
    const prices = [...Array(7).fill(10), ...Array(7).fill(12)];
    expect(weeklyAverageMovePct(utcSeries(prices))).toBeCloseTo(20, 5);
  });

  it("is negative for a declining average and smooths a single-day spike", () => {
    const declining = [...Array(7).fill(20), ...Array(7).fill(16)]; // 20→16 = −20%
    expect(weeklyAverageMovePct(utcSeries(declining))).toBeCloseTo(-20, 5);
    // A single +140% day (10→24) in the recent week smooths to a ~20% weekly
    // average move — far below the raw daily spike.
    const spike = [10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 24];
    const move = weeklyAverageMovePct(utcSeries(spike))!;
    expect(move).toBeGreaterThan(0);
    expect(move).toBeLessThan(30);
  });

  it("returns null without enough history for both windows", () => {
    expect(weeklyAverageMovePct(utcSeries([10]))).toBeNull();
    expect(weeklyAverageMovePct([])).toBeNull();
  });
});
