// What does this decklist cost to build? Prices come from tcgcsv.com's daily
// mirror of the TCGplayer catalog (category 89) — the same feed the price
// tracker runs on, queried directly rather than through the database because
// riftbound:sync only stores the top 200 cards by price and a decklist is
// mostly bulk commons.
//
// A decklist names CARDS, not printings, so each card is priced at the CHEAPEST
// printing on the market: that is what a player actually pays to build the
// deck. Alt arts and signature printings of the same card therefore never
// inflate the number.

import type { DeckRow } from "./registry";

const CATEGORY = 89;
const BASE = `https://tcgcsv.com/tcgplayer/${CATEGORY}`;
// tcgcsv rejects the default undici user-agent with a 401.
const HEADERS = { "User-Agent": "flipdeck/1.0 (+https://github.com/sammor327/flipdeck)" };

/**
 * Card names collapse to a comparison key: the Registry writes
 * "Kai'Sa, Daughter of the Void" and TCGplayer writes
 * "Kai'Sa - Daughter of the Void", so comma and dash both become a space and
 * everything that isn't a letter, digit or space is dropped.
 */
export function nameKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ") // "(Alternate Art)" and friends
    .replace(/[,\-–—]/g, " ")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export interface CardPrice {
  /** Cheapest market price across printings, USD. */
  market: number;
  /** Cheapest listed price across printings, USD — the realistic buy-it price. */
  low: number;
}

interface Product {
  productId: number;
  name: string;
  extendedData?: { name: string; value: string }[];
}
interface PriceRow {
  productId: number;
  lowPrice: number | null;
  marketPrice: number | null;
  subTypeName: string;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

/**
 * Fold the catalog into name → cheapest price. Exported for tests: it is the
 * part with a rule in it (sealed products excluded, min across printings).
 */
export function foldPrices(products: Product[], prices: Map<number, PriceRow[]>): Map<string, CardPrice> {
  const out = new Map<string, CardPrice>();
  for (const p of products) {
    // Singles carry extendedData; booster packs, displays and bundles don't.
    if (!p.extendedData?.some((e) => e.name === "Number")) continue;
    const rows = prices.get(p.productId) ?? [];
    const market = rows.map((r) => r.marketPrice).filter((v): v is number => v != null && v > 0);
    const low = rows.map((r) => r.lowPrice).filter((v): v is number => v != null && v > 0);
    if (market.length === 0 && low.length === 0) continue;

    const key = nameKey(p.name);
    const cand: CardPrice = {
      market: market.length ? Math.min(...market) : Math.min(...low),
      low: low.length ? Math.min(...low) : Math.min(...market),
    };
    const prev = out.get(key);
    if (!prev) out.set(key, cand);
    else out.set(key, { market: Math.min(prev.market, cand.market), low: Math.min(prev.low, cand.low) });
  }
  return out;
}

let memo: Map<string, CardPrice> | null = null;

/** Cheapest-printing price per card name, for the whole Riftbound catalog. */
export async function loadPrices(): Promise<Map<string, CardPrice>> {
  if (memo) return memo;
  const groups = await fetchJson<{ results: { groupId: number }[] }>(`${BASE}/groups`);
  const products: Product[] = [];
  const prices = new Map<number, PriceRow[]>();
  for (const g of groups.results) {
    const [prod, price] = await Promise.all([
      fetchJson<{ results: Product[] }>(`${BASE}/${g.groupId}/products`),
      fetchJson<{ results: PriceRow[] }>(`${BASE}/${g.groupId}/prices`),
    ]);
    products.push(...prod.results);
    for (const row of price.results) {
      const arr = prices.get(row.productId);
      if (arr) arr.push(row);
      else prices.set(row.productId, [row]);
    }
  }
  memo = foldPrices(products, prices);
  return memo;
}

export interface DeckPrice {
  main: number;
  sideboard: number;
  total: number;
  /** The five costliest cards in the list, most expensive line first. */
  topCards: { card: string; qty: number; each: number; line: number }[];
  /** Card names with no price match — surfaced so a silent zero never ships. */
  unpriced: string[];
}

/**
 * Price a decklist. Runes are excluded: the rune pool is a fixed resource
 * players already own and pricing it makes every deck look $10 more expensive
 * than it is.
 */
export function priceDeck(deck: DeckRow, prices: Map<string, CardPrice>): DeckPrice {
  const lines: { card: string; qty: number; each: number; line: number; section: string }[] = [];
  const unpriced: string[] = [];

  for (const section of deck.sections ?? []) {
    if (section.section === "rune_pool") continue;
    for (const { card, qty } of section.cards) {
      const price = prices.get(nameKey(card));
      if (!price) {
        unpriced.push(card);
        continue;
      }
      lines.push({ card, qty, each: price.market, line: price.market * qty, section: section.section });
    }
  }

  const sum = (s: string) => lines.filter((l) => l.section === s).reduce((t, l) => t + l.line, 0);
  const main = sum("main");
  const sideboard = sum("sideboard");
  return {
    main,
    sideboard,
    total: main + sideboard,
    topCards: [...lines]
      .sort((a, b) => b.line - a.line)
      .slice(0, 5)
      .map(({ card, qty, each, line }) => ({ card, qty, each, line })),
    unpriced: [...new Set(unpriced)],
  };
}
