// One card catalog merged from the two sources that each know something the
// other doesn't:
//
//   Rift Registry (cards.json)  — clean names, parsed domains, and art on
//                                 art.riftregistry.com. Covers OGN/OGS/UNL/SFD.
//   tcgcsv (TCGplayer mirror)   — the whole printed catalog INCLUDING Vendetta,
//                                 plus the prices. Names use " - " where the
//                                 Registry uses ", ".
//
// The Registry snapshot stops at Spiritforged, so a Vendetta card (the Nasus
// deck's legend, among others) exists only on the tcgcsv side. Merging is
// therefore not an optimisation — without it those cards can't be rendered at
// all. Registry wins on any field both supply, because its text is already
// parsed rather than HTML.

import { loadCards, type RegistryCard } from "./registry";
import { CATALOG_SUPPLEMENT, CATALOG_TEXT_FIXES, type CatalogTextFix } from "./catalog-supplement";

const CATEGORY = 89;
const BASE = `https://tcgcsv.com/tcgplayer/${CATEGORY}`;
// tcgcsv rejects the default undici user-agent with a 401.
const HEADERS = { "User-Agent": "flipdeck/1.0 (+https://github.com/sammor327/flipdeck)" };

export interface CatalogCard {
  /** Display name, in the Registry's "Diana, Scorn of the Moon" style. */
  name: string;
  /** "UNL-197" — also the art filename stem. */
  cardId: string | null;
  type: string | null;
  energy: number | null;
  might: number | null;
  power: number | null;
  domains: string[];
  /** Rules text, plain (Registry) or de-tagged HTML (tcgcsv). */
  text: string | null;
  /** Where to vendor art from. */
  artUrl: string | null;
  /** Cheapest market/low price across printings, USD. */
  price: { market: number; low: number } | null;
}

export interface TcgProduct {
  productId: number;
  name: string;
  groupId: number;
  extendedData?: { name: string; value: string }[];
}
export interface TcgPriceRow {
  productId: number;
  lowPrice: number | null;
  marketPrice: number | null;
  subTypeName: string;
}

/** Match key: case- and punctuation-insensitive, so ", " and " - " agree. */
export function catalogKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

let tcgMemo: { products: TcgProduct[]; prices: Map<number, TcgPriceRow[]>; sets: Map<number, string> } | null = null;

/** The whole Riftbound catalog and its price table, fetched once per process. */
export async function loadTcg(): Promise<NonNullable<typeof tcgMemo>> {
  if (tcgMemo) return tcgMemo;
  const groups = await fetchJson<{ results: { groupId: number; abbreviation: string }[] }>(`${BASE}/groups`);
  const products: TcgProduct[] = [];
  const prices = new Map<number, TcgPriceRow[]>();
  const sets = new Map<number, string>();
  for (const g of groups.results) {
    sets.set(g.groupId, g.abbreviation);
    const [prod, price] = await Promise.all([
      fetchJson<{ results: TcgProduct[] }>(`${BASE}/${g.groupId}/products`),
      fetchJson<{ results: TcgPriceRow[] }>(`${BASE}/${g.groupId}/prices`),
    ]);
    products.push(...prod.results);
    for (const row of price.results) {
      const arr = prices.get(row.productId);
      if (arr) arr.push(row);
      else prices.set(row.productId, [row]);
    }
  }
  tcgMemo = { products, prices, sets };
  return tcgMemo;
}

function ext(p: TcgProduct, field: string): string | undefined {
  return p.extendedData?.find((e) => e.name === field)?.value;
}

function num(v: string | undefined): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * TCGplayer separates a character's name and epithet with " - "; the Registry
 * uses ", ". Normalised to the Registry style so both sources render one way.
 */
export function tcgDisplayName(name: string): string {
  return name.replace(/ - /, ", ").replace(/\s*\([^)]*\)\s*$/, "").trim();
}

/** True for a printing variant — "(Overnumbered)", "(Alternate Art)", "(Foil)". */
function isVariantPrinting(rawName: string): boolean {
  return /\([^)]*\)\s*$/.test(rawName);
}

/**
 * House style bans em dashes from anything that reaches a graphic, and card
 * rules text carries them as the keyword separator ("[DEATHKNELL] — Play two
 * tokens"). A colon is what that dash means, so it substitutes cleanly; an em
 * dash anywhere else becomes a comma.
 */
export function stripEmDash(text: string): string {
  return text
    .replace(/\s*—\s*/g, (_m, offset: number, whole: string) => {
      const before = whole.slice(0, offset).trimEnd();
      // A keyword separator: "]", an ALL-CAPS word, or a digit right before it.
      return /(\]|\b[A-Z]{3,}|\d)$/.test(before) ? ": " : ", ";
    })
    .replace(/\s+/g, " ")
    .trim();
}

/** Strip the HTML tcgcsv wraps its rules text in. */
function detag(html: string | undefined): string | null {
  if (!html) return null;
  const text = html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  return stripEmDash(text);
}

function cardIdOf(p: TcgProduct, sets: Map<number, string>): string | null {
  const number = ext(p, "Number");
  const abbr = sets.get(p.groupId);
  if (!number || !abbr) return null;
  const n = parseInt(number.split("/")[0], 10);
  return Number.isFinite(n) ? `${abbr}-${String(n).padStart(3, "0")}` : null;
}

function cheapest(rows: TcgPriceRow[]): { market: number; low: number } | null {
  const market = rows.map((r) => r.marketPrice).filter((v): v is number => v != null && v > 0);
  const low = rows.map((r) => r.lowPrice).filter((v): v is number => v != null && v > 0);
  if (market.length === 0 && low.length === 0) return null;
  return {
    market: market.length ? Math.min(...market) : Math.min(...low),
    low: low.length ? Math.min(...low) : Math.min(...market),
  };
}

function fromRegistry(c: RegistryCard): CatalogCard {
  return {
    name: c.cardName,
    cardId: c.cardId,
    type: c.type,
    energy: c.energy,
    might: c.might,
    power: c.power,
    domains: c.domains ?? [],
    text: c.text ? stripEmDash(c.text) : null,
    artUrl: c.cardId ? `https://art.riftregistry.com/full/${c.cardId}.webp` : null,
    price: null,
  };
}

/**
 * Merged catalog keyed by `catalogKey(name)`.
 *
 * A decklist names CARDS, not printings, so price is the cheapest printing on
 * the market — what a player actually pays to build the deck — and alternate
 * arts never inflate it.
 */
export async function loadCatalog(): Promise<Map<string, CatalogCard>> {
  const [registry, tcg] = await Promise.all([loadCards(), loadTcg()]);
  const out = new Map<string, CatalogCard>();
  /** Keys whose description/art currently come from a variant printing. */
  const variantSourced = new Set<string>();

  for (const card of registry.values()) out.set(catalogKey(card.cardName), fromRegistry(card));
  // Printed cards neither source knows yet (see catalog-supplement.ts). Set
  // before the tcgcsv pass so a price attaches the day tcgcsv lists them.
  for (const card of CATALOG_SUPPLEMENT) if (!out.has(catalogKey(card.name))) out.set(catalogKey(card.name), { ...card });

  for (const p of tcg.products) {
    // Singles carry extendedData; booster packs, displays and bundles don't.
    if (!ext(p, "Number")) continue;
    const display = tcgDisplayName(p.name);
    const key = catalogKey(display);
    const price = cheapest(tcg.prices.get(p.productId) ?? []);
    const existing = out.get(key);

    if (existing) {
      // Already described; take only the price, and the cheapest one across
      // every printing that shares the name.
      if (price && (!existing.price || price.market < existing.price.market)) existing.price = price;
      // If the description came from a variant printing and this is the base
      // one, adopt the base printing's id and art — otherwise a card whose
      // only Registry-absent printing was "(Overnumbered)" renders with that
      // printing's alternate art.
      if (!existing.cardId || (variantSourced.has(key) && !isVariantPrinting(p.name))) {
        existing.cardId = cardIdOf(p, tcg.sets) ?? existing.cardId;
        existing.artUrl = `https://tcgplayer-cdn.tcgplayer.com/product/${p.productId}_in_1000x1000.jpg`;
        variantSourced.delete(key);
      }
      continue;
    }
    if (isVariantPrinting(p.name)) variantSourced.add(key);
    out.set(key, {
      name: display,
      cardId: cardIdOf(p, tcg.sets),
      type: ext(p, "Card Type") ?? null,
      energy: num(ext(p, "Energy Cost")),
      might: num(ext(p, "Might")),
      power: num(ext(p, "Power Cost")),
      domains: (ext(p, "Domain") ?? "").split(";").map((d) => d.trim()).filter(Boolean),
      text: detag(ext(p, "Description")),
      artUrl: `https://tcgplayer-cdn.tcgplayer.com/product/${p.productId}_in_1000x1000.jpg`,
      price,
    });
  }
  applyTextFixes(out);
  return out;
}

/**
 * Correct the rules text of cards both sources list wrongly (see
 * CATALOG_TEXT_FIXES). Applies only while the merged text is still the known
 * wrong string, so a corrected source simply wins.
 */
export function applyTextFixes(catalog: Map<string, CatalogCard>, fixes: CatalogTextFix[] = CATALOG_TEXT_FIXES): void {
  for (const fix of fixes) {
    const card = catalog.get(catalogKey(fix.name));
    if (!card || card.cardId !== fix.cardId || card.text === fix.text) continue;
    if (card.text === fix.wrong) {
      card.text = fix.text;
    } else {
      console.warn(
        `catalog: ${fix.name} (${fix.cardId}) text no longer matches the known-wrong string, ` +
          `so the CATALOG_TEXT_FIXES entry was not applied. Source now reads: ${card.text ?? "(none)"}`
      );
    }
  }
}

export function lookup(catalog: Map<string, CatalogCard>, name: string): CatalogCard | undefined {
  // " - Starter" is a printing qualifier (starter-deck lists write it), not
  // part of the card's name — same normalisation spirit as the
  // "(Overnumbered)" strip above.
  return catalog.get(catalogKey(name)) ?? catalog.get(catalogKey(name.replace(/\s*-\s*starter\s*$/i, "")));
}

/**
 * Filename a card's art is vendored under in public/deck-cards.
 *
 * The extension has to match the actual bytes: the Registry serves WebP but the
 * TCGplayer CDN (the only source for Vendetta) serves JPEG, and writing JPEG
 * bytes to a .webp name only renders because browsers sniff images. Deriving
 * the name here keeps the writer (build.ts) and the reader (the components)
 * agreeing on one answer.
 */
export function artFileName(card: Pick<CatalogCard, "cardId" | "artUrl">): string | null {
  if (!card.cardId || !card.artUrl) return null;
  const ext = card.artUrl.match(/\.(webp|jpg|jpeg|png)(?:\?|$)/i)?.[1].toLowerCase() ?? "webp";
  return `${card.cardId}.${ext === "jpeg" ? "jpg" : ext}`;
}
