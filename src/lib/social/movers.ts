// Daily-movers selection + tweet copy. Pure module (no I/O, no React) so the
// ranking and the 280-char budget logic are unit-testable; fetchMovers.ts is
// the Prisma boundary and run.ts the orchestrator.

import { formatMoney, formatSignedPercent } from "../format";
import type { SeriesPoint } from "./chart";

// ── Categories ───────────────────────────────────────────────────────────────
// Two audiences, two lists: "Playables" are the standard prints you sleeve up
// (any normal rarity); "Collectables" are the chase pieces — alternate arts,
// showcase printings, lettered variant numbers, promo/limited sets, and
// non-standard rarities.

export type MoverCategory = "playable" | "collectable";

const STANDARD_RARITIES = new Set(["common", "uncommon", "rare", "epic", "legendary"]);
const COLLECTABLE_NAME = /\(alternate art\)|\(showcase\)|\(serialized\)|\(extended art\)|\(foil etched\)/i;
const LIMITED_SET = /promo|bundle|judge|organized play|worlds/i;

export function classifyCard(card: {
  name: string;
  rarity: string;
  setName: string;
  collectorNumber: string;
}): MoverCategory {
  if (COLLECTABLE_NAME.test(card.name)) return "collectable";
  if (/\d[a-z]$/i.test(card.collectorNumber)) return "collectable"; // 197a-style variants
  if (LIMITED_SET.test(card.setName)) return "collectable";
  if (!STANDARD_RARITIES.has(card.rarity.toLowerCase())) return "collectable";
  return "playable";
}

/** Everything the renderer + tweet builder need about one mover. */
export interface DailyMover {
  cardId: string;
  name: string;
  setName: string;
  setCode: string;
  collectorNumber: string;
  rarity: string;
  finish: string;
  category: MoverCategory;
  /** Rift Registry play score (mean share-of-field over last 3 events), [0,1]. */
  playScore: number;
  price: number;
  movePct: number;
  /** Recent NM/tcgplayer/market series (ascending time) for the price chart. */
  series: SeriesPoint[];
  /** Card.imageUrl — real art when present (see CardArt.tsx for the policy). */
  imageUrl: string | null;
  /**
   * imageUrl downloaded + inlined as a data URI (resvg can't fetch over the
   * network). Absent/null → render.ts draws the generated card face instead,
   * matching the app's CardArt fallback.
   */
  artDataUri?: string | null;
}

/**
 * Rank candidates by 24h move magnitude — "biggest movers" means both spikes
 * and crashes, so the sort key is |delta|, not delta. Cards with no delta
 * (null) or a flat 0.00% carry no story and are excluded rather than padding
 * the list. Ties break toward the higher-priced card: a 5% move on a $12 card
 * is more tweetable than 5% on a $0.30 common.
 */
export function pickTopMovers<T extends { movePct: number | null; price: number }>(
  candidates: T[],
  n = 3
): T[] {
  return candidates
    .filter((c) => c.movePct != null && c.movePct !== 0)
    .sort(
      (a, b) =>
        Math.abs((b.movePct as number)) - Math.abs((a.movePct as number)) ||
        b.price - a.price
    )
    .slice(0, n);
}

// ── Prioritization by competitive play frequency ─────────────────────────────
// Cards seen in recent competitive events (Rift Registry playScore) are
// weighted UP and unplayed cards are weighted DOWN, so meta staples outrank
// collectable/promo price OUTLIERS even when the outlier's raw % move is
// larger. An unplayed card carries only PLAY_BASE_WEIGHT of its magnitude, so
// a promo spike surfaces only when nothing played moved meaningfully; a
// maximally-played card (~35% of field) counts its move ~13× an unplayed
// card's. Magnitude still decides among cards of similar play.
export const PLAY_BASE_WEIGHT = 0.3; // unplayed cards' share of their raw magnitude
export const DEFAULT_PLAY_BOOST = 10;

/** Priority = |move| × play weight. Higher = more likely to be featured. */
export function priorityScore(
  movePct: number,
  playScore: number,
  boost = DEFAULT_PLAY_BOOST,
  base = PLAY_BASE_WEIGHT
): number {
  return Math.abs(movePct) * (base + boost * Math.max(0, playScore));
}

/**
 * Movers that gained (delta>0) and dropped (delta<0), each ranked by priority.
 * A `minPrice` floor keeps penny cards out: a 3¢ move on a $0.10 card is +40%
 * but is noise, not a story. `minAbs` drops essentially-flat cards.
 */
export function splitByDirection<T extends { movePct: number | null; playScore: number; price: number }>(
  candidates: T[],
  opts: { boost?: number; minAbs?: number; minPrice?: number } = {}
): { gainers: T[]; losers: T[] } {
  const minAbs = opts.minAbs ?? 2;
  const minPrice = opts.minPrice ?? 3;
  const usable = candidates.filter(
    (c) => c.movePct != null && Math.abs(c.movePct) >= minAbs && c.price >= minPrice
  );
  const byPriority = (a: T, b: T) =>
    priorityScore(b.movePct as number, b.playScore, opts.boost) -
      priorityScore(a.movePct as number, a.playScore, opts.boost) ||
    b.price - a.price;
  return {
    gainers: usable.filter((c) => (c.movePct as number) > 0).sort(byPriority),
    losers: usable.filter((c) => (c.movePct as number) < 0).sort(byPriority),
  };
}

/** "Jul 10" style short date for tweet copy; UTC-independent (local time). */
export function shortDate(now: Date): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(now);
}

/** "Thursday, July 10, 2026" for the graphic header. */
export function longDate(now: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(now);
}

const TWEET_MAX = 280;

export interface TweetSection {
  label: string;
  movers: Pick<DailyMover, "name" | "price" | "movePct">[];
}

/**
 * Tweet copy for the daily post, grouped by category:
 *   "Playables:" then one "+12.4% Card Name → $34.10" line per mover, then
 * "Collectables:" likewise. Empty sections are dropped. If the assembled
 * tweet would blow the 280-char budget, card names are truncated (never the
 * numbers — the numbers ARE the content).
 */
export function buildTweetText(
  sections: TweetSection[],
  opts: { gameName: string; now: Date; hashtags?: string }
): string {
  const hashtags = opts.hashtags ?? "#Riftbound #TCG";
  const header = `📊 ${opts.gameName} daily movers — ${shortDate(opts.now)}`;
  const footer = hashtags.trim();
  const live = sections.filter((s) => s.movers.length > 0);

  const line = (m: Pick<DailyMover, "name" | "price" | "movePct">, nameLen?: number) => {
    const name = nameLen != null && m.name.length > nameLen ? `${m.name.slice(0, nameLen - 1)}…` : m.name;
    return `${formatSignedPercent(m.movePct)} ${name} → ${formatMoney(m.price)}`;
  };

  const assemble = (nameLen?: number) =>
    [header, ...live.flatMap((s) => [`${s.label}:`, ...s.movers.map((m) => line(m, nameLen))]), footer]
      .filter(Boolean)
      .join("\n");

  let text = assemble();
  // Shrink names until the tweet fits; 12 chars is the floor before dropping
  // the hashtags entirely as a last resort.
  for (let nameLen = 40; text.length > TWEET_MAX && nameLen >= 12; nameLen -= 4) {
    text = assemble(nameLen);
  }
  if (text.length > TWEET_MAX) {
    text = [header, ...live.flatMap((s) => [`${s.label}:`, ...s.movers.map((m) => line(m, 12))])]
      .join("\n")
      .slice(0, TWEET_MAX);
  }
  return text;
}
