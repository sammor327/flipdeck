// Price-chart geometry for the social outputs — a proper "stock chart" with
// gridlines, price ticks, date ticks, and point markers. Pure math/layout
// (no SVG, no React) so the static renderer and the Remotion component share
// one source of truth and it unit-tests without a rasterizer.

import { formatMoney } from "../format";

export interface SeriesPoint {
  /** epoch ms */
  t: number;
  /** price */
  p: number;
}

export interface ChartBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ChartLayout {
  /** Downsampled polyline for the price line, in canvas coordinates. */
  line: { x: number; y: number }[];
  /** Marker dots (≤ markerCount, always includes first + last points). */
  markers: { x: number; y: number; p: number; t: number }[];
  /** Horizontal gridlines with price labels (bottom, middle, top). */
  yTicks: { y: number; label: string }[];
  /** Date ticks along the x axis (first, middle, last). */
  xTicks: { x: number; label: string; anchor: "start" | "middle" | "end" }[];
}

/** Evenly sample `max` items from `arr`, always keeping first and last. */
export function downsample<T>(arr: T[], max: number): T[] {
  if (arr.length <= max || max < 2) return arr.length <= max ? arr : arr.slice(0, max);
  const out: T[] = [];
  for (let i = 0; i < max; i++) {
    out.push(arr[Math.round((i / (max - 1)) * (arr.length - 1))]);
  }
  return out;
}

/** "Jul 3" style tick label, local time. */
export function tickDate(t: number): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(t));
}

/** Collapse a timestamped series to one close per UTC calendar day, ascending. */
export function dailyCloses(series: SeriesPoint[]): number[] {
  const byDay = new Map<string, number>();
  for (const s of [...series].sort((a, b) => a.t - b.t)) {
    byDay.set(new Date(s.t).toISOString().slice(0, 10), s.p); // last write wins = day's close
  }
  return [...byDay.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, p]) => p);
}

/**
 * Point-to-point price move over the last `days` calendar days: latest daily
 * close vs the close ~`days` ago (by daily index). When history is shorter
 * than the window it measures from the oldest close available. Used for the
 * monthly compilation ("moves within the last 4 weeks", days = 28).
 */
export function moveOverDays(series: SeriesPoint[], days: number): number | null {
  const closes = dailyCloses(series);
  if (closes.length < 2) return null;
  const latest = closes[closes.length - 1];
  const past = closes[Math.max(0, closes.length - 1 - days)];
  if (past === 0) return null;
  return ((latest - past) / past) * 100;
}

/**
 * Most-recent weekly-average price move: the mean daily close over the last 7
 * days vs the mean over the prior 7 days, as a percent. Averaging smooths the
 * single-day noise the 24h delta carries. Returns null when there isn't enough
 * history for both windows (needs points on both sides of the 7-day split).
 */
export function weeklyAverageMovePct(series: SeriesPoint[]): number | null {
  const days = dailyCloses(series);
  if (days.length < 2) return null;
  const recent = days.slice(-7);
  const prior = days.slice(-14, -7);
  if (recent.length === 0 || prior.length === 0) return null;
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  const priorMean = mean(prior);
  if (priorMean === 0) return null;
  return ((mean(recent) - priorMean) / priorMean) * 100;
}

/**
 * Lay out a series inside a box. Returns null when there's nothing to chart
 * (fewer than 2 points). A flat series gets an artificial ±2% price pad so the
 * line sits mid-box instead of hugging an edge.
 */
export function buildChart(
  series: SeriesPoint[],
  box: ChartBox,
  opts: { maxLinePoints?: number; markerCount?: number } = {}
): ChartLayout | null {
  if (series.length < 2) return null;
  const maxLinePoints = opts.maxLinePoints ?? 160;
  const markerCount = opts.markerCount ?? 8;

  const t0 = series[0].t;
  const t1 = series[series.length - 1].t;
  const tSpan = Math.max(1, t1 - t0);

  const prices = series.map((s) => s.p);
  const pMin = Math.min(...prices);
  const pMax = Math.max(...prices);
  const pad = pMax === pMin ? Math.max(0.02 * pMax, 0.01) : (pMax - pMin) * 0.09;
  const lo = pMin - pad;
  const hi = pMax + pad;

  const toX = (t: number) => box.x + ((t - t0) / tSpan) * box.w;
  const toY = (p: number) => box.y + box.h - ((p - lo) / (hi - lo)) * box.h;

  const line = downsample(series, maxLinePoints).map((s) => ({ x: toX(s.t), y: toY(s.p) }));
  const markers = downsample(series, markerCount).map((s) => ({ x: toX(s.t), y: toY(s.p), p: s.p, t: s.t }));

  // Price gridlines at the true data min / mid / max — labels report real
  // prices, not padded domain bounds.
  const yLevels = pMax === pMin ? [pMin] : [pMin, (pMin + pMax) / 2, pMax];
  const yTicks = yLevels.map((p) => ({ y: toY(p), label: formatMoney(p) }));

  const xLevels = [t0, t0 + tSpan / 2, t1];
  const anchors: ("start" | "middle" | "end")[] = ["start", "middle", "end"];
  const xTicks = xLevels.map((t, i) => ({ x: toX(t), label: tickDate(t), anchor: anchors[i] }));

  return { line, markers, yTicks, xTicks };
}

/** SVG path string for a chart line. */
export function linePath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  return `M${points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L")}`;
}

/** Closed area path under the line, for a soft fill down to the box floor. */
export function areaPath(points: { x: number; y: number }[], box: ChartBox): string {
  if (points.length === 0) return "";
  const floor = box.y + box.h;
  return `${linePath(points)} L${points[points.length - 1].x.toFixed(1)},${floor.toFixed(1)} L${points[0].x.toFixed(1)},${floor.toFixed(1)} Z`;
}
