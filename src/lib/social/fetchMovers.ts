// Prisma boundary for the daily social post: cached MarketStats for one game
// → ranked DailyMovers with sparklines. Ranking itself lives in movers.ts
// (pure); this file is query + shape only, mirroring queries.ts patterns.

import { prisma } from "../db";
import type { GameSlug } from "../constants";
import { moveOverDays, weeklyAverageMovePct, type SeriesPoint } from "./chart";
import { classifyCard, splitByDirection, type DailyMover } from "./movers";
import { getPlayData, normalizeCardKey } from "./riftRegistry";

// Two weeks + a day: the price chart shows a fortnight and the week-over-week
// average move needs a full 7-day window on each side of the 7-day split.
const CHART_DAYS = 15;
/** Monthly compilation window: 4 weeks + a couple days of buffer. */
const COMPILE_DAYS = 30;

/** Timestamped NM/tcgplayer/market series per card, over the given window. */
async function seriesMap(cardIds: string[], days = CHART_DAYS): Promise<Map<string, SeriesPoint[]>> {
  const map = new Map<string, SeriesPoint[]>();
  if (cardIds.length === 0) return map;
  const since = new Date(Date.now() - days * 24 * 3600 * 1000);
  const rows = await prisma.pricePoint.findMany({
    where: { cardId: { in: cardIds }, marketplace: "tcgplayer", condition: "NM", priceType: "market", capturedAt: { gte: since } },
    orderBy: { capturedAt: "asc" },
    select: { cardId: true, price: true, capturedAt: true },
  });
  for (const r of rows) {
    const arr = map.get(r.cardId) ?? map.set(r.cardId, []).get(r.cardId)!;
    arr.push({ t: r.capturedAt.getTime(), p: r.price });
  }
  return map;
}

export interface DirectionalMovers {
  gainers: DailyMover[];
  losers: DailyMover[];
  /** Rift Registry events the play-frequency weighting drew on (for credit line). */
  metaEvents: string[];
}

/**
 * Top gainers and losers by MOST-RECENT WEEKLY-AVERAGE price move (mean of the
 * last 7 days vs the prior 7), WEIGHTED by competitive play frequency (Rift
 * Registry, last 3 events) so meta staples beat price outliers. Every card's
 * fortnight series is loaded once — it drives both the move metric and the
 * sparkline. `topN` gainers + `topN` losers are returned; category rides along
 * as a per-card chip.
 */
export async function fetchDailyMovers(gameSlug: GameSlug, topN = 6): Promise<DirectionalMovers> {
  const [stats, play] = await Promise.all([
    prisma.marketStat.findMany({ where: { card: { game: { slug: gameSlug } } }, include: { card: true } }),
    getPlayData(),
  ]);

  const series = await seriesMap(stats.map((s) => s.cardId));

  const candidates = stats.map((s) => {
    const cardSeries = series.get(s.cardId) ?? [];
    return {
      stat: s,
      cardSeries,
      category: classifyCard(s.card),
      playScore: play.scores.get(normalizeCardKey(s.card.setCode, s.card.collectorNumber)) ?? 0,
      movePct: weeklyAverageMovePct(cardSeries),
      price: s.currentPrice,
    };
  });

  const { gainers, losers } = splitByDirection(candidates, {
    minPrice: Number(process.env.SOCIAL_MIN_PRICE) || undefined,
    boost: Number(process.env.SOCIAL_PLAY_BOOST) || undefined,
  });
  const top = { gainers: gainers.slice(0, topN), losers: losers.slice(0, topN) };

  const toMover = ({ stat, cardSeries, category, playScore, movePct }: (typeof candidates)[number]): DailyMover => ({
    cardId: stat.cardId,
    name: stat.card.name,
    setName: stat.card.setName,
    setCode: stat.card.setCode,
    collectorNumber: stat.card.collectorNumber,
    rarity: stat.card.rarity,
    finish: stat.card.finish,
    category,
    playScore,
    price: stat.currentPrice,
    movePct: movePct as number, // splitByDirection filtered nulls
    series: cardSeries,
    imageUrl: stat.card.imageUrl,
  });

  return { gainers: top.gainers.map(toMover), losers: top.losers.map(toMover), metaEvents: play.events };
}

export interface DirectionalCompilation {
  movers: DailyMover[];
  /** All catalog cards (name + imageUrl) for same-champion art fallback. */
  pool: { name: string; imageUrl: string | null }[];
  windowDays: number;
}

/**
 * ALL cards moving in one direction over `windowDays`, ranked by move
 * magnitude (biggest first) — the source for the paginated gainer / drop
 * compilation graphics. `minPrice` floors out penny noise; drops use a lower
 * floor than gainers because far fewer cards fall than rise.
 */
export async function fetchDirectional(
  gameSlug: GameSlug,
  direction: "up" | "down",
  windowDays = 28,
  minPrice = 3
): Promise<DirectionalCompilation> {
  const stats = await prisma.marketStat.findMany({ where: { card: { game: { slug: gameSlug } } }, include: { card: true } });
  const series = await seriesMap(stats.map((s) => s.cardId), COMPILE_DAYS);

  const scored = stats
    .map((s) => {
      const cardSeries = series.get(s.cardId) ?? [];
      return {
        stat: s,
        cardSeries,
        category: classifyCard(s.card),
        movePct: moveOverDays(cardSeries, windowDays),
        price: s.currentPrice,
      };
    })
    .filter((c) => c.movePct != null && c.price >= minPrice && (direction === "up" ? c.movePct >= 1 : c.movePct <= -1))
    .sort((a, b) =>
      direction === "up" ? (b.movePct as number) - (a.movePct as number) : (a.movePct as number) - (b.movePct as number)
    );

  const movers: DailyMover[] = scored.map(({ stat, cardSeries, category, movePct }) => ({
    cardId: stat.cardId,
    name: stat.card.name,
    setName: stat.card.setName,
    setCode: stat.card.setCode,
    collectorNumber: stat.card.collectorNumber,
    rarity: stat.card.rarity,
    finish: stat.card.finish,
    category,
    playScore: 0,
    price: stat.currentPrice,
    movePct: movePct as number,
    series: cardSeries,
    imageUrl: stat.card.imageUrl,
  }));

  const pool = stats.map((s) => ({ name: s.card.name, imageUrl: s.card.imageUrl }));
  return { movers, pool, windowDays };
}

/**
 * A single ranked list of the top `n` cards by ABSOLUTE price move over the
 * last `windowDays` (default 4 weeks) — both risers and fallers, for the
 * monthly landscape compilation. Raw magnitude (not play-weighted): the point
 * is to show the month's biggest action. A `minPrice` floor keeps penny-noise
 * out. `movePct` on each mover is the 4-week move; `series` is the 30-day line.
 */
export async function fetchCompilation(
  gameSlug: GameSlug,
  n = 30,
  windowDays = 28
): Promise<{ movers: DailyMover[]; windowDays: number }> {
  const [stats, play] = await Promise.all([
    prisma.marketStat.findMany({ where: { card: { game: { slug: gameSlug } } }, include: { card: true } }),
    getPlayData(),
  ]);
  const series = await seriesMap(stats.map((s) => s.cardId), COMPILE_DAYS);
  const minPrice = Number(process.env.SOCIAL_MIN_PRICE) || 3;

  const ranked = stats
    .map((s) => {
      const cardSeries = series.get(s.cardId) ?? [];
      return {
        stat: s,
        cardSeries,
        category: classifyCard(s.card),
        playScore: play.scores.get(normalizeCardKey(s.card.setCode, s.card.collectorNumber)) ?? 0,
        movePct: moveOverDays(cardSeries, windowDays),
        price: s.currentPrice,
      };
    })
    .filter((c) => c.movePct != null && Math.abs(c.movePct) >= 1 && c.price >= minPrice)
    .sort((a, b) => Math.abs(b.movePct as number) - Math.abs(a.movePct as number) || b.price - a.price)
    .slice(0, n);

  const movers: DailyMover[] = ranked.map(({ stat, cardSeries, category, playScore, movePct }) => ({
    cardId: stat.cardId,
    name: stat.card.name,
    setName: stat.card.setName,
    setCode: stat.card.setCode,
    collectorNumber: stat.card.collectorNumber,
    rarity: stat.card.rarity,
    finish: stat.card.finish,
    category,
    playScore,
    price: stat.currentPrice,
    movePct: movePct as number,
    series: cardSeries,
    imageUrl: stat.card.imageUrl,
  }));

  return { movers, windowDays };
}
