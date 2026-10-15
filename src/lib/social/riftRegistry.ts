// Cross-project bridge to Rift Registry (github: sammor327/riftregistry, live at
// riftregistry.com) — the owner's Riftbound tournament-analytics site. It
// publishes per-event "top cards" tables (each card's share of the field), so
// FlipDeck can weight its price movers toward cards people actually PLAY in
// recent competitive events, over collectable/promo price outliers.
//
// Source of truth: the live site's static data endpoints (so the daily post
// works in production without the sibling repo). Resolution order per fetch:
//   1. HTTP  RIFT_REGISTRY_URL/data/…          (default https://riftregistry.com)
//   2. local RIFT_REGISTRY_LOCAL/…             (the sibling repo's Working Files/data)
//   3. cache social-out/rift-playscores.json   (last good aggregate)
//   4. empty map                               (neutral — no reprioritization)
//
// Join key is the card's GAME identity — "SETCODE-NUMBER" (e.g. OGN-197) with
// the letter suffix and zero-padding normalized off — so an alternate-art or
// foil printing inherits the play score of its standard print. Registry rows
// also carry the TCGplayer productId in ImageURL, kept as a secondary signal.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

const HEADERS = { "User-Agent": "flipdeck/1.0 (+https://github.com/sammor327/flipdeck)" };
const EVENTS_TO_AGGREGATE = 3;
const CACHE_PATH = join(process.cwd(), "social-out", "rift-playscores.json");

export interface TopCardRow {
  CardID: string;
  CardName: string;
  PercentOfField: string; // "37.71%"
  ImageURL?: string;
}

export interface PlayData {
  /** SETCODE-NUM (normalized) → mean share-of-field across the last 3 events, [0,1]. */
  scores: Map<string, number>;
  /** TCGplayer productIds of cards that appear in the last-3-events top cards. */
  playedProductIds: Set<number>;
  /** Event ids aggregated, most recent first (for captions/credits). */
  events: string[];
}

/** Normalize a game-card identity to "SETCODE-NUM" (suffix + zero-padding removed). */
export function normalizeCardKey(setCode: string, collectorNumber: string): string {
  const num = parseInt(String(collectorNumber).replace(/\D+$/, ""), 10);
  return `${setCode.toUpperCase()}-${Number.isFinite(num) ? num : collectorNumber}`;
}

/** Normalize a Registry CardID ("OGN-183", "OGN-183a") to the same key space. */
export function normalizeRegistryId(cardId: string): string | null {
  const m = String(cardId).match(/^(.+)-(\d+)[a-z]?$/i);
  if (!m) return null;
  return `${m[1].toUpperCase()}-${parseInt(m[2], 10)}`;
}

function productIdOf(imageUrl: string | undefined): number | null {
  const m = imageUrl?.match(/product\/(\d+)/);
  return m ? Number(m[1]) : null;
}

/**
 * Aggregate per-event top-card tables into one play score per card key: the
 * MEAN share-of-field across all N events (absent from an event counts as 0),
 * so a consistent staple outranks a card that spiked in a single event. Pure;
 * exported for tests.
 */
export function aggregatePlayScores(
  perEvent: TopCardRow[][]
): { scores: Map<string, number>; playedProductIds: Set<number> } {
  const n = Math.max(1, perEvent.length);
  const sums = new Map<string, number>();
  const playedProductIds = new Set<number>();
  for (const rows of perEvent) {
    for (const row of rows) {
      const key = normalizeRegistryId(row.CardID);
      if (!key) continue;
      const pct = parseFloat(row.PercentOfField) / 100;
      if (!Number.isFinite(pct)) continue;
      sums.set(key, (sums.get(key) ?? 0) + pct);
      const pid = productIdOf(row.ImageURL);
      if (pid) playedProductIds.add(pid);
    }
  }
  const scores = new Map<string, number>();
  for (const [key, sum] of sums) scores.set(key, sum / n);
  return { scores, playedProductIds };
}

function baseUrl(): string {
  return (process.env.RIFT_REGISTRY_URL || "https://riftregistry.com").replace(/\/$/, "");
}
function localDir(): string {
  return process.env.RIFT_REGISTRY_LOCAL || join(process.cwd(), "..", "riftregistry", "Working Files", "data");
}

async function fetchJson<T>(path: string): Promise<T | null> {
  // HTTP first, then the sibling repo on disk.
  try {
    const res = await fetch(`${baseUrl()}/data/${path}`, { headers: HEADERS, signal: AbortSignal.timeout(20000) });
    if (res.ok) return (await res.json()) as T;
  } catch {
    /* fall through to local */
  }
  try {
    const file = join(localDir(), path);
    if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    /* fall through to caller */
  }
  return null;
}

interface EventIndex {
  events: { id: string; start_date: string }[];
}

/** Per-event top-cards filename, e.g. RQ-UTR-2026 + 2026-06-13 → top-cards-rq-utr-2026-20260613.json */
function topCardsFile(id: string, startDate: string): string {
  return `top-cards-${id.toLowerCase()}-${startDate.replace(/-/g, "")}.json`;
}

function rowsOf(json: unknown): TopCardRow[] {
  if (Array.isArray(json)) return json as TopCardRow[];
  if (json && typeof json === "object") {
    const arr = Object.values(json as Record<string, unknown>).find(Array.isArray);
    if (arr) return arr as TopCardRow[];
  }
  return [];
}

function readCache(): PlayData | null {
  try {
    if (!existsSync(CACHE_PATH)) return null;
    const c = JSON.parse(readFileSync(CACHE_PATH, "utf8")) as {
      scores: [string, number][];
      playedProductIds: number[];
      events: string[];
    };
    return { scores: new Map(c.scores), playedProductIds: new Set(c.playedProductIds), events: c.events };
  } catch {
    return null;
  }
}

function writeCache(data: PlayData): void {
  try {
    mkdirSync(join(process.cwd(), "social-out"), { recursive: true });
    writeFileSync(
      CACHE_PATH,
      JSON.stringify({ scores: [...data.scores], playedProductIds: [...data.playedProductIds], events: data.events })
    );
  } catch {
    /* cache is best-effort */
  }
}

const EMPTY: PlayData = { scores: new Map(), playedProductIds: new Set(), events: [] };

/**
 * Play scores aggregated from Rift Registry's last-3-events top-card tables.
 * Never throws: any failure degrades to the last-good cache, then to a neutral
 * empty map so the daily post still runs. The live/cache result is memoized
 * per process.
 */
let memo: PlayData | null = null;
export async function getPlayData(): Promise<PlayData> {
  if (memo) return memo;

  const index = await fetchJson<EventIndex>("events/_index.json");
  if (!index?.events?.length) {
    memo = readCache() ?? EMPTY;
    return memo;
  }

  const byDate = [...index.events].sort((a, b) => (a.start_date < b.start_date ? 1 : -1));
  const perEvent: TopCardRow[][] = [];
  const events: string[] = [];
  for (const ev of byDate) {
    if (perEvent.length >= EVENTS_TO_AGGREGATE) break;
    const json = await fetchJson<unknown>(topCardsFile(ev.id, ev.start_date));
    const rows = rowsOf(json);
    if (rows.length === 0) continue; // event without a top-cards export → skip
    perEvent.push(rows);
    events.push(ev.id);
  }

  if (perEvent.length === 0) {
    memo = readCache() ?? EMPTY;
    return memo;
  }

  const { scores, playedProductIds } = aggregatePlayScores(perEvent);
  memo = { scores, playedProductIds, events };
  writeCache(memo);
  return memo;
}
