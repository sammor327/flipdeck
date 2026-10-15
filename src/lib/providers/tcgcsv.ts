// Real Riftbound prices via tcgcsv.com — a daily mirror of TCGplayer's
// catalog + pricing (category 89, "Riftbound: League of Legends TCG").
//
// tcgcsv refreshes once per day, so the whole category's price table is
// cached in-module for an hour and every card lookup within a tick hits the
// cache. Cards are matched by Card.tcgplayerId (productId), which the
// riftbound:sync importer fills. Quotes deduplicate against `previous`: if
// the newest stored tcgplayer/NM market quote already carries today's price,
// the provider returns [] so a 60s worker cadence doesn't spam identical
// rows between daily refreshes.
//
// IMPORTANT: riftbound is registered WITHOUT the mock fallback (see
// index.ts) — an empty result here must mean "nothing new", never "invent a
// fake price".

import type { PriceProvider, ProviderCardRef, ProviderQuote } from "./types";

const CATEGORY = 89;
const BASE = "https://tcgcsv.com/tcgplayer";
const CACHE_TTL_MS = 60 * 60 * 1000;
/** Skip re-inserting an identical price observed within this window. */
export const DEDUPE_WINDOW_MS = 12 * 60 * 60 * 1000;

// tcgcsv rejects the default undici user-agent with a 401.
const HEADERS = { "User-Agent": "flipdeck/1.0 (+https://github.com/sammor327/flipdeck)" };

export interface TcgcsvPrice {
  productId: number;
  lowPrice: number | null;
  marketPrice: number | null;
  subTypeName: string;
}

/**
 * Pure dedupe rule: drop the new observation when the latest previous
 * tcgplayer/NM quote of the same priceType has the identical price and is
 * fresher than the window. Exported for tests.
 */
export function isDuplicateQuote(
  previous: ProviderQuote[] | undefined,
  priceType: "market" | "low",
  price: number,
  now: Date
): boolean {
  const last = (previous ?? [])
    .filter((q) => q.marketplace === "tcgplayer" && q.condition === "NM" && q.priceType === priceType)
    .sort((a, b) => (b.capturedAt?.getTime() ?? 0) - (a.capturedAt?.getTime() ?? 0))[0];
  if (!last || last.price !== price) return false;
  const age = now.getTime() - (last.capturedAt?.getTime() ?? 0);
  return age < DEDUPE_WINDOW_MS;
}

let cache: { at: number; prices: Map<number, TcgcsvPrice> } | null = null;
let inflight: Promise<Map<number, TcgcsvPrice>> | null = null;

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** productId → Normal-subtype price row for the whole category, cached 1h. */
async function categoryPrices(): Promise<Map<number, TcgcsvPrice>> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.prices;
  if (inflight) return inflight;
  inflight = (async () => {
    const groups = await fetchJson<{ results: { groupId: number }[] }>(`${BASE}/${CATEGORY}/groups`);
    const map = new Map<number, TcgcsvPrice>();
    for (const g of groups.results) {
      const prices = await fetchJson<{ results: TcgcsvPrice[] }>(`${BASE}/${CATEGORY}/${g.groupId}/prices`);
      for (const p of prices.results) {
        // Normal printing wins; fall back to whatever subtype exists.
        if (p.subTypeName === "Normal" || !map.has(p.productId)) map.set(p.productId, p);
      }
    }
    cache = { at: Date.now(), prices: map };
    return map;
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}

/**
 * Map a tcgcsv price row to quotes. TCGplayer's **marketPrice** becomes the
 * "market" quote — the price type every downstream surface keys on (MarketStat
 * currentPrice, deltas, movers, charts). lowPrice is stored as "low" and only
 * feeds cross-market spread math, never the headline numbers. Pure; exported
 * for tests.
 */
export function quotesFromRow(
  row: Pick<TcgcsvPrice, "marketPrice" | "lowPrice">,
  previous: ProviderQuote[] | undefined,
  now: Date
): ProviderQuote[] {
  // No capturedAt: the worker stamps quotes with the TICK's `now`. A
  // provider-side timestamp can postdate the tick clock, leaving the fresh
  // point "in the future" for the stat pass (delta24h read 0% once).
  const quotes: ProviderQuote[] = [];
  if (row.marketPrice != null && !isDuplicateQuote(previous, "market", row.marketPrice, now)) {
    quotes.push({ marketplace: "tcgplayer", condition: "NM", priceType: "market", price: row.marketPrice, currency: "USD" });
  }
  if (row.lowPrice != null && !isDuplicateQuote(previous, "low", row.lowPrice, now)) {
    quotes.push({ marketplace: "tcgplayer", condition: "NM", priceType: "low", price: row.lowPrice, currency: "USD" });
  }
  return quotes;
}

export const tcgcsvProvider: PriceProvider = {
  id: "tcgcsv",
  supports: (game) => game === "riftbound",
  async fetchQuotes(card: ProviderCardRef): Promise<ProviderQuote[]> {
    try {
      if (!card.tcgplayerId) return [];
      const prices = await categoryPrices();
      const row = prices.get(Number(card.tcgplayerId));
      if (!row) return [];
      return quotesFromRow(row, card.previous, new Date());
    } catch {
      // Contract: never throw. Empty means "nothing new" — with the mock
      // fallback disabled for riftbound, no fake data can leak in.
      return [];
    }
  },
};
