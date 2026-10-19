// The Sideways Studio price pack (2026-10-17, Sam: "a stocks and card price
// analysis segment sponsored by TCGplayer and Cardmarket ... historical
// prices of specific cards over 1, 7, 14, 30, 90 and 365 days ... the
// biggest movers ... the major beats of Riftbound on the chart ... FlipDeck
// should have all the price information and the way to get the prices.
// Rift Registry should have the aggregate decklist data, schedule of events,
// and even player photos").
//
//   npm run sideways:prices            capture today, rebuild the pack
//   npm run sideways:prices -- --no-fetch   rebuild from what is on disk
//
// Writes out/sideways/riftbound-prices.json, the one file Sideways Studio
// loads (Look and setup > Setup > Price pack, or the Price desk tab).
//
// Where each part comes from:
//   - TCGplayer prices: tcgcsv.com's daily mirror, category 89, one
//     snapshot a day saved under out/sideways/prices/tcgplayer/<date>.json,
//     each product's market, lowest listing and mid price (mid from
//     2026-10-17's change on; the days before it carry market and low).
//     tcgcsv took its price ARCHIVE offline in October 2026 ("temporarily
//     removed due to rising server costs ... no workarounds"), so past days
//     cannot be backfilled from it any more: history is what this script has
//     captured, plus the days FlipDeck's own database already held (seeded
//     once from prisma/dev.db, 2026-06-21 to 2026-08-30 for ~290 cards).
//     Run it once a day to keep the line unbroken; tcgcsv asks that a price
//     file be fetched no more than once in 24 hours, so a day already on disk
//     is never fetched again.
//   - Cardmarket: the public price guide (downloads.s3.cardmarket.com,
//     idGame 22 = Riftbound), saved per day under prices/cardmarket/. Each
//     guide carries the trend, the average sell price, the lowest listing
//     and the 1, 7 and 30 day averages, so even the first day has some
//     history in it. Sideways Studio lets the operator pick which of each
//     sponsor's prices a graphic shows (US and EU prices differ).
//   - Sponsor logos: any file in out/sideways/logos/ named tcgplayer.* or
//     cardmarket.* (svg, png, webp) sits beside the pack, and Sideways
//     Studio uses it in the "Prices by" lockup and the price tiles.
//   - Beats and stories: Rift Registry, from the sibling repo's Working
//     Files/data when it is there (RIFT_REGISTRY_LOCAL), else the live site:
//     set releases and the ban list (rules_wiki.json), every event with its
//     winner, top cut, their decks and photos, and each card's share of the
//     field.

import { loadEnvFile } from "../../src/lib/env";
loadEnvFile(".env.local");
loadEnvFile();

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import { join } from "path";

const OUT = join(process.cwd(), "out", "sideways");
const SNAP = join(OUT, "prices");
const TCG_DIR = join(SNAP, "tcgplayer");
const CM_DIR = join(SNAP, "cardmarket");
const PACK = join(OUT, "riftbound-prices.json");

const TCGCSV = "https://tcgcsv.com";
const CATEGORY = 89;
const TCG_HEADERS = { "User-Agent": "flipdeck/1.0 (+https://github.com/sammor327/flipdeck)" };
const CM_GAME = 22;
const CM_BASE = "https://downloads.s3.cardmarket.com/productCatalog";
const RR_BASE = (process.env.RIFT_REGISTRY_URL || "https://riftregistry.com").replace(/\/$/, "");
const RR_LOCAL = process.env.RIFT_REGISTRY_LOCAL || join(process.cwd(), "..", "riftregistry", "Working Files", "data");
const RR_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
  Referer: "https://riftregistry.com/",
};

// The sets a card can belong to, in release order, and the promo groups
// whose cards are reprints of them.
const MAIN_SETS = ["OGN", "OGS", "SFD", "UNL", "VEN", "RAD"];
const DOMAINS = ["Fury", "Calm", "Mind", "Body", "Chaos", "Order"];

type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any

const cents = (v: unknown): number | null => {
  const n = Number(v);
  return v === null || v === undefined || !Number.isFinite(n) || n <= 0 ? null : Math.round(n * 100);
};
const norm = (s: string) => String(s || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
const day = (d: Date) => d.toISOString().slice(0, 10);

async function getJson(url: string, headers: Record<string, string>, timeoutMs = 60000): Promise<Json> {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}
async function getText(url: string, headers: Record<string, string>): Promise<string> {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.text();
}
function readJson(path: string): Json {
  return JSON.parse(readFileSync(path, "utf8"));
}
function writeJson(path: string, value: unknown) {
  writeFileSync(path, JSON.stringify(value));
}

// --- Rift Registry: local copy first, the live site second ---

async function rr(path: string): Promise<Json | null> {
  const local = join(RR_LOCAL, ...path.split("/"));
  if (existsSync(local)) {
    try { return readJson(local); } catch { /* fall through to the site */ }
  }
  try { return await getJson(`${RR_BASE}/data/${path}`, RR_HEADERS, 120000); } catch { return null; }
}

// --- TCGplayer through tcgcsv ---

interface TcgGroup { groupId: number; abbreviation: string; name: string; publishedOn: string }
interface TcgProduct { productId: number; name: string; groupId: number; extendedData?: { name: string; value: string }[] }
interface TcgPrice { productId: number; marketPrice: number | null; lowPrice: number | null; midPrice?: number | null; subTypeName: string }

const ext = (p: TcgProduct, key: string) => (p.extendedData || []).find((e) => e.name === key)?.value || "";

async function tcgCatalog() {
  const groups: TcgGroup[] = (await getJson(`${TCGCSV}/tcgplayer/${CATEGORY}/groups`, TCG_HEADERS)).results;
  const products: TcgProduct[] = [];
  for (const g of groups) {
    const list: TcgProduct[] = (await getJson(`${TCGCSV}/tcgplayer/${CATEGORY}/${g.groupId}/products`, TCG_HEADERS)).results;
    for (const p of list) if (ext(p, "Number")) products.push({ ...p, groupId: g.groupId });
  }
  return { groups, products };
}

// Today's TCGplayer prices, once per tcgcsv publication day: the Normal
// printing when a product has one, else its only (foil) printing, the same
// preference FlipDeck's live provider uses.
async function captureTcg(groups: TcgGroup[]) {
  const stamp = (await getText(`${TCGCSV}/last-updated.txt`, TCG_HEADERS)).trim().slice(0, 10);
  const file = join(TCG_DIR, `${stamp}.json`);
  if (existsSync(file)) {
    console.log(`[tcgplayer] ${stamp} already captured`);
    return;
  }
  // [market, low, printing (N or F), mid]
  const rows: Record<string, [number | null, number | null, string, number | null]> = {};
  for (const g of groups) {
    const list: TcgPrice[] = (await getJson(`${TCGCSV}/tcgplayer/${CATEGORY}/${g.groupId}/prices`, TCG_HEADERS)).results;
    for (const p of list) {
      const have = rows[p.productId];
      if (have && have[2] === "N") continue;
      rows[p.productId] = [cents(p.marketPrice), cents(p.lowPrice), p.subTypeName === "Normal" ? "N" : "F", cents(p.midPrice)];
    }
  }
  writeJson(file, { source: "tcgcsv", asOf: stamp, rows });
  console.log(`[tcgplayer] ${stamp}: ${Object.keys(rows).length} products`);
}

// The days FlipDeck's database already held, written once as snapshots so
// the pack starts with them. Never overwrites a captured day.
async function seedFromDb() {
  const dbFile = join(process.cwd(), "prisma", "dev.db");
  if (!existsSync(dbFile)) return;
  const { prisma } = await import("../../src/lib/db");
  try {
    const game = await prisma.game.findUnique({ where: { slug: "riftbound" }, select: { id: true } });
    if (!game) return;
    const cards = await prisma.card.findMany({ where: { gameId: game.id, tcgplayerId: { not: null } }, select: { id: true, tcgplayerId: true } });
    const pidOf = new Map<string, number>();
    for (const c of cards) pidOf.set(c.id, Number(c.tcgplayerId));
    const points = await prisma.pricePoint.findMany({
      where: { cardId: { in: [...pidOf.keys()] }, marketplace: "tcgplayer", priceType: { in: ["market", "low"] } },
      select: { cardId: true, priceType: true, price: true, capturedAt: true },
      orderBy: { capturedAt: "asc" },
    });
    const byDay = new Map<string, Record<string, [number | null, number | null, string]>>();
    for (const p of points) {
      const stamp = day(p.capturedAt);
      if (!byDay.has(stamp)) byDay.set(stamp, {});
      const rows = byDay.get(stamp)!;
      const pid = pidOf.get(p.cardId)!;
      const row = rows[pid] || [null, null, "N"];
      if (p.priceType === "market") row[0] = cents(p.price); else row[1] = cents(p.price);
      rows[pid] = row;
    }
    let wrote = 0;
    for (const [stamp, rows] of byDay) {
      const file = join(TCG_DIR, `${stamp}.json`);
      if (existsSync(file)) continue;
      writeJson(file, { source: "flipdeck-db", asOf: stamp, rows });
      wrote += 1;
    }
    if (wrote) console.log(`[tcgplayer] seeded ${wrote} days from FlipDeck's database`);
  } finally {
    await prisma.$disconnect();
  }
}

// --- Cardmarket's public price guide ---

// A day's row: [trend, avg1, avg7, avg30, low, then the same five foil, then
// avg, avg foil]. The average sell price came in 2026-10-17; a day file
// from before it is fetched again once to add it (the guide is a static
// file, so this costs nothing).
const CM_ROW = 12;
async function captureCardmarket() {
  const guide = await getJson(`${CM_BASE}/priceGuide/price_guide_${CM_GAME}.json`, {});
  const stamp = String(guide.createdAt || new Date().toISOString()).slice(0, 10);
  const file = join(CM_DIR, `${stamp}.json`);
  const singles = await getJson(`${CM_BASE}/productList/products_singles_${CM_GAME}.json`, {});
  writeJson(join(SNAP, "cardmarket-singles.json"), singles);
  if (existsSync(file)) {
    const had = readJson(file);
    const first = Object.values(had.rows || {})[0] as unknown[] | undefined;
    if (first && first.length >= CM_ROW) {
      console.log(`[cardmarket] ${stamp} already captured`);
      return;
    }
  }
  const rows: Record<string, (number | null)[]> = {};
  for (const g of guide.priceGuides || []) {
    rows[g.idProduct] = [
      cents(g.trend), cents(g.avg1), cents(g.avg7), cents(g.avg30), cents(g.low),
      cents(g["trend-foil"]), cents(g["avg1-foil"]), cents(g["avg7-foil"]), cents(g["avg30-foil"]), cents(g["low-foil"]),
      cents(g.avg), cents(g["avg-foil"]),
    ];
  }
  writeJson(file, { source: "cardmarket", asOf: stamp, createdAt: guide.createdAt, rows });
  console.log(`[cardmarket] ${stamp}: ${Object.keys(rows).length} products`);
}

// --- the cards ---

interface RrCard { cardId: string; cardName: string; type: string | null; domains: string[] | null }

function cardLookup(cards: RrCard[], renames: Record<string, string>) {
  const byName = new Map<string, RrCard[]>();
  for (const c of cards) {
    if (!c || !c.cardId || /[a-z]$/.test(c.cardId)) continue;
    const k = norm(c.cardName);
    if (!byName.has(k)) byName.set(k, []);
    byName.get(k)!.push(c);
  }
  for (const [from, to] of Object.entries(renames || {})) {
    const hit = byName.get(norm(to));
    if (hit && !byName.has(norm(from))) byName.set(norm(from), hit);
  }
  const byId = new Map(cards.map((c) => [c.cardId, c]));
  return {
    byId,
    find(name: string, set = ""): RrCard | null {
      const list = byName.get(norm(name)) || [];
      return list.find((c) => c.cardId.startsWith(`${set}-`)) || list[0] || null;
    },
  };
}

// A TCGplayer product's printing: the plain card, an alternate art (a
// letter after the number), an overnumbered (a star), a special or
// signature art, or a promo reprint.
function variantOf(p: TcgProduct, set: string): string {
  const num = ext(p, "Number").split("/")[0];
  if (!MAIN_SETS.includes(set)) return "promo";
  if (/signature/i.test(p.name)) return "signature";
  if (/^SP/i.test(num) || /special art/i.test(p.name)) return "special";
  if (num.includes("*") || /overnumbered/i.test(p.name)) return "overnumbered";
  if (/[a-z]$/i.test(num) || /alternate art/i.test(p.name)) return "alt";
  return "";
}
const plainName = (name: string) => String(name || "").replace(/\s*\([^)]*\)\s*$/g, "").trim();

// --- the pack ---

function snapshots(dir: string) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().map((f) => readJson(join(dir, f)));
}

const TIER_KIND: Record<string, string> = {
  regional_qualifier: "rq", regional_championship: "rc", showdown_series: "showdown", world_championship: "worlds",
};
function tierOf(ev: Json): string {
  const t = ev?.provenance?.tier;
  if (t && TIER_KIND[t]) return TIER_KIND[t];
  const id = String(ev?.id || "");
  if (/^(RQ|RO)-/.test(id)) return "rq";
  if (/^RC-/.test(id)) return "rc";
  if (/^(SHOWDOWN|SDS)-/.test(id) || /SHOWDOWN/.test(id)) return "showdown";
  return "other";
}
const KIND_SHORT: Record<string, string> = { rq: "RQ", rc: "RC", showdown: "Showdown", worlds: "Worlds", other: "" };
function shortName(ev: Json, kind: string): string {
  const city = String(ev.city || "").trim();
  if (kind === "rc") {
    const region = String(ev?.provenance?.region || "").toUpperCase() || (String(ev.id).split("-")[1] || "");
    return `RC ${region || city}`.trim();
  }
  // No city: the event's id names the place (SHOWDOWN-GENG, RQ-HOU-2025).
  const fromId = String(ev.id || "").replace(/^(RQ|RO|RC|SHOWDOWN|SDS)-/, "").replace(/-?(SHOWDOWN|\d{4})$/g, "").replace(/-/g, " ");
  const where = city || fromId.charAt(0) + fromId.slice(1).toLowerCase();
  return `${KIND_SHORT[kind] || "Event"} ${where}`.trim();
}

async function build() {
  const { groups, products } = await tcgCatalog();
  const rrCards: RrCard[] = (await rr("cards.json")) || [];
  const aliases = (await rr("cards_aliases.json")) || {};
  const lookup = cardLookup(rrCards, aliases.renames || {});
  const groupById = new Map(groups.map((g) => [g.groupId, g]));

  const tcgSnaps = snapshots(TCG_DIR);
  const cmSnaps = snapshots(CM_DIR);
  const tcgDays: string[] = tcgSnaps.map((s) => s.asOf);
  const cmDays: string[] = cmSnaps.map((s) => s.asOf);

  // Cardmarket products onto TCGplayer's: each Cardmarket expansion votes
  // for the set whose plain cards share its names, then a name in that set
  // takes the expansion's first-listed product with that name (the plain
  // printing; the alternates are listed after it).
  const singlesFile = join(SNAP, "cardmarket-singles.json");
  const cmSingles: Json[] = existsSync(singlesFile) ? readJson(singlesFile).products || [] : [];
  const setNames = new Map<string, Set<string>>();
  for (const p of products) {
    const g = groupById.get(p.groupId);
    if (!g || !MAIN_SETS.includes(g.abbreviation)) continue;
    if (variantOf(p, g.abbreviation)) continue;
    if (!setNames.has(g.abbreviation)) setNames.set(g.abbreviation, new Set());
    setNames.get(g.abbreviation)!.add(norm(plainName(p.name)));
  }
  const expansions = new Map<number, Json[]>();
  for (const s of cmSingles) {
    if (!expansions.has(s.idExpansion)) expansions.set(s.idExpansion, []);
    expansions.get(s.idExpansion)!.push(s);
  }
  const cmFirst = new Map<string, number>(); // "SET|name" -> idProduct
  for (const [, list] of expansions) {
    let best = "";
    let bestHits = 0;
    for (const [set, names] of setNames) {
      const hits = list.filter((s) => names.has(norm(s.name))).length;
      if (hits > bestHits) { best = set; bestHits = hits; }
    }
    // An expansion that is mostly a set's own cards is that set; a promo
    // run that only reprints a few is left alone.
    if (!best || bestHits < Math.max(8, list.length * 0.6)) continue;
    for (const s of [...list].sort((a, b) => a.idProduct - b.idProduct)) {
      const key = `${best}|${norm(s.name)}`;
      if (!cmFirst.has(key)) cmFirst.set(key, s.idProduct);
    }
  }

  // One series per TCGplayer price: 0 market, 1 lowest listing, 3 mid.
  const tcgSeries = (pid: number, at = 0) => tcgSnaps.map((s) => (s.rows[pid] && s.rows[pid][at] !== undefined ? s.rows[pid][at] : null));
  const tcgSub = (pid: number) => {
    for (let i = tcgSnaps.length - 1; i >= 0; i -= 1) if (tcgSnaps[i].rows[pid]) return tcgSnaps[i].rows[pid][2];
    return "N";
  };

  const out: Json[] = [];
  for (const p of products) {
    const g = groupById.get(p.groupId);
    if (!g) continue;
    const set = g.abbreviation;
    const rawNum = ext(p, "Number").split("/")[0];
    const type = ext(p, "Card Type");
    if (/rune/i.test(type) || /^R\d/i.test(rawNum) || /token/i.test(type)) continue;
    const variant = variantOf(p, set);
    const name = plainName(p.name);
    // The card it prints: the same number in a main set, else the name.
    let card: RrCard | null = null;
    if (MAIN_SETS.includes(set) && /^\d+/.test(rawNum)) {
      const id = `${set}-${String(parseInt(rawNum, 10)).padStart(3, "0")}`;
      const hit = lookup.byId.get(id);
      if (hit && norm(hit.cardName) === norm(name)) card = hit;
    }
    if (!card) card = lookup.find(name, MAIN_SETS.includes(set) ? set : "");
    const alt = variant === "alt" && card ? `${card.cardId}${(rawNum.match(/[a-z]$/i) || ["a"])[0].toLowerCase()}` : "";
    const t = tcgSeries(p.productId, 0);
    const cmId = !variant && MAIN_SETS.includes(set) ? cmFirst.get(`${set}|${norm(name)}`) || 0 : 0;
    // Cardmarket's trend for the same finish TCGplayer's price is for: a
    // foil-only product reads the foil column first.
    const foil = tcgSub(p.productId) === "F";
    // Each Cardmarket price is a plain column and a foil one: trend 0/5,
    // avg1 1/6, avg7 2/7, avg30 3/8, low 4/9, avg 10/11.
    const cmPick = (row: (number | null)[] | undefined, plainAt = 0, foilAt = 5) => {
      if (!row) return null;
      const a = row[plainAt] ?? null;
      const b = row[foilAt] ?? null;
      return foil ? b ?? a : a ?? b;
    };
    const cmSeries = (plainAt: number, foilAt: number) => (cmId ? cmSnaps.map((s) => cmPick(s.rows[cmId], plainAt, foilAt)) : []);
    const c = cmSeries(0, 5);
    const last = cmId ? cmSnaps.length && cmSnaps[cmSnaps.length - 1].rows[cmId] : null;
    if (!t.some((v) => v !== null) && !c.some((v) => v !== null)) continue;
    const domains = (card && Array.isArray(card.domains) ? card.domains : String(ext(p, "Domain")).split(/[;,]/).map((d) => d.trim()))
      .filter((d) => DOMAINS.includes(d));
    out.push({
      id: String(p.productId),
      card: alt || (card ? card.cardId : ""),
      base: card ? card.cardId : "",
      name,
      set,
      num: rawNum,
      variant,
      rarity: ext(p, "Rarity"),
      type: (card && card.type) || type,
      domains,
      foil,
      tcg: p.productId,
      cm: cmId || 0,
      // TCGplayer: market, lowest listing, mid. Cardmarket: trend, average
      // sell, lowest listing, and its 1, 7 and 30 day averages a day.
      t,
      tl: tcgSeries(p.productId, 1),
      tm: tcgSeries(p.productId, 3),
      c,
      ca: cmSeries(10, 11),
      cl: cmSeries(4, 9),
      c1: cmSeries(1, 6),
      c7: cmSeries(2, 7),
      c30: cmSeries(3, 8),
      cs: last ? (foil
        ? { trend: last[5] ?? last[0], avg1: last[6] ?? last[1], avg7: last[7] ?? last[2], avg30: last[8] ?? last[3], low: last[9] ?? last[4], avg: last[11] ?? last[10] ?? null }
        : { trend: last[0] ?? last[5], avg1: last[1] ?? last[6], avg7: last[2] ?? last[7], avg30: last[3] ?? last[8], low: last[4] ?? last[9], avg: last[10] ?? last[11] ?? null }) : null,
    });
  }

  // --- beats: set releases, the ban list and the events ---
  const beats: Json[] = [];
  const wiki = await rr("rules_wiki.json");
  const seen = new Set<string>();
  for (const s of wiki?.sets || []) {
    if (!s.release_en || s.code === "OGS") continue;
    const label = String(s.key || s.code).replace(/\s*\/.*$/, "");
    if (seen.has(label)) continue;
    seen.add(label);
    beats.push({ id: `release-${s.code}`, kind: "release", date: s.release_en, label: `${label} release`, short: label, set: s.code });
  }
  for (const g of groups) {
    if (!g.publishedOn || ![...MAIN_SETS, "LGC"].includes(g.abbreviation) || g.abbreviation === "OGS") continue;
    if (beats.some((b) => b.kind === "release" && b.set === g.abbreviation)) continue;
    beats.push({ id: `release-${g.abbreviation}`, kind: "release", date: g.publishedOn.slice(0, 10), label: `${g.name} release`, short: g.name, set: g.abbreviation });
  }
  const bans = new Map<string, Json>();
  for (const e of wiki?.entries || []) {
    if (e.kind !== "ban" || !e.effective) continue;
    if (!bans.has(e.effective)) bans.set(e.effective, { id: `ban-${e.effective}`, kind: "ban", date: e.effective, label: "Ban list update", short: "Ban list", cards: [], note: "" });
    const b = bans.get(e.effective);
    for (const c of e.cards || []) if (c.cardId && !b.cards.includes(c.cardId)) b.cards.push(c.cardId);
    if (!b.note) b.note = String(e.summary || "").split(/(?<=\.)\s/)[0].slice(0, 200);
  }
  beats.push(...bans.values());

  const players: Record<string, Json> = {};
  const playerRows: Json[] = (await rr("players.json")) || [];
  const photoOf = new Map<number, Json>();
  for (const p of playerRows) photoOf.set(Number(p.playerId), p);
  const events: Record<string, Json> = {};
  const decks: Record<string, Json> = {};
  const index = await rr("events/_index.json");
  // Rift Registry's own corrections (manual_overrides.json, local only):
  // many scraped events carry no city and a wrong country, and the
  // Showdowns read better under the registry's display names.
  const overrides = new Map<string, Json>();
  for (const o of (await rr("manual_overrides.json"))?.event_overrides || []) if (o && o.event) overrides.set(o.event, o);
  const idOfName = (name: string) => {
    const hit = lookup.find(String(name || ""));
    return hit ? hit.cardId : "";
  };
  for (const entry of index?.events || []) {
    const doc = await rr(`events/${entry.file || `${entry.id}.json`}`);
    if (!doc?.event || doc.event.hidden) continue;
    const fix = overrides.get(doc.event.id) || {};
    const ev = { ...doc.event, ...(fix.city ? { city: fix.city } : {}), ...(fix.country ? { country: fix.country } : {}), ...(fix.name ? { name: fix.name } : {}) };
    const kind = tierOf(ev);
    const status = String(ev.status || "");
    const base = {
      id: ev.id, kind, date: ev.start_date, end: ev.end_date || ev.start_date, label: ev.name, short: shortName(ev, kind),
      city: ev.city || "", country: ev.country || "", players: Number(ev.total_players) || 0, format: ev.set_format || "",
      upcoming: status === "Upcoming",
    };
    beats.push({ ...base, eventId: ev.id });
    const results: Json[] = (doc.results && doc.results.rows) || [];
    const deckRows: Json[] = (doc.decks && doc.decks.rows) || [];
    if (!results.length || !deckRows.length) continue;
    const deckOf = new Map<number, Json>();
    for (const d of deckRows) if (d && d.player_id != null) deckOf.set(Number(d.player_id), d);
    const ranked = results.filter((r) => Number.isFinite(Number(r.rank)) && Number(r.rank) > 0).sort((a, b) => a.rank - b.rank);
    const top = ranked.slice(0, 8);
    const topIds = new Set(top.map((r) => Number(r.player_id)));
    // Each card's presence: decks running it in the main deck, of the field
    // and of the top cut, and how many the winner ran.
    const field = new Map<string, number>();
    const cut = new Map<string, number>();
    const winnerCopies = new Map<string, number>();
    const winner = top.length ? Number(top[0].player_id) : -1;
    let fieldDecks = 0;
    for (const d of deckRows) {
      const main = (d.sections || []).find((s: Json) => s.section === "main");
      if (!main) continue;
      fieldDecks += 1;
      const ids = new Set<string>();
      for (const c of main.cards || []) {
        const id = idOfName(c.card);
        if (!id) continue;
        ids.add(id);
        if (Number(d.player_id) === winner) winnerCopies.set(id, (winnerCopies.get(id) || 0) + Number(c.qty || 0));
      }
      for (const id of ids) {
        field.set(id, (field.get(id) || 0) + 1);
        if (topIds.has(Number(d.player_id))) cut.set(id, (cut.get(id) || 0) + 1);
      }
    }
    const cards: Record<string, number[]> = {};
    for (const [id, n] of field) {
      if (n / Math.max(1, fieldDecks) < 0.01 && !cut.get(id)) continue;
      cards[id] = [n, cut.get(id) || 0, winnerCopies.get(id) || 0];
    }
    const topOut: Json[] = [];
    for (const r of top) {
      const pid = Number(r.player_id);
      const who = photoOf.get(pid);
      players[pid] = players[pid] || {
        name: who ? `${who.firstName || ""} ${who.lastName || ""}`.trim() || r.player_name : r.player_name,
        tag: (who && who.gamertag) || r.tag || "",
        photo: who && who.hasHeadshot ? who.headshotTall : "",
        square: who && who.hasHeadshot ? who.headshotSquare : "",
      };
      const d = deckOf.get(pid);
      const key = `${ev.id}::${pid}`;
      if (d) {
        const section = (k: string) => ((d.sections || []).find((s: Json) => s.section === k)?.cards || [])
          .map((c: Json) => [idOfName(c.card) || c.card, Number(c.qty) || 0]);
        decks[key] = {
          legend: idOfName(d.legend) || d.legend, champion: idOfName(d.champion) || d.champion,
          battlefields: (d.battlefields || []).map((b: string) => idOfName(b) || b),
          main: section("main"), side: section("sideboard"), runes: section("rune_pool"), name: d.deck_name || "",
        };
      }
      topOut.push({ rank: r.rank, player: pid, legend: idOfName(r.legend) || r.legend, record: r.record || "", deck: d ? key : "" });
    }
    events[ev.id] = { ...base, decks: fieldDecks, top: topOut, cards };
    console.log(`[rift registry] ${ev.id}: ${fieldDecks} decks, ${Object.keys(cards).length} cards`);
  }
  beats.sort((a, b) => String(a.date).localeCompare(String(b.date)));

  const sets = groups
    .filter((g) => MAIN_SETS.includes(g.abbreviation))
    .map((g) => ({ code: g.abbreviation, name: g.name, released: String(g.publishedOn || "").slice(0, 10) }));

  const pack = {
    format: "sideways-price-pack/1",
    builtAt: new Date().toISOString(),
    game: "riftbound",
    tcgplayer: { currency: "USD", days: tcgDays, asOf: tcgDays[tcgDays.length - 1] || "", note: "TCGplayer market price via tcgcsv.com" },
    cardmarket: { currency: "EUR", days: cmDays, asOf: cmDays[cmDays.length - 1] || "", note: "Cardmarket price trend (public price guide)" },
    sets,
    products: out,
    beats,
    events,
    decks,
    players,
  };
  writeJson(PACK, pack);
  const size = (JSON.stringify(pack).length / 1024 / 1024).toFixed(2);
  console.log(`[pack] ${out.length} products, ${tcgDays.length} TCGplayer days (${tcgDays[0] || "-"} to ${pack.tcgplayer.asOf || "-"}), ${cmDays.length} Cardmarket days, ${beats.length} beats, ${Object.keys(events).length} events with decks, ${size} MB -> ${PACK}`);
}

async function main() {
  mkdirSync(TCG_DIR, { recursive: true });
  mkdirSync(CM_DIR, { recursive: true });
  const fetchToday = !process.argv.includes("--no-fetch");
  if (fetchToday) {
    const groups: TcgGroup[] = (await getJson(`${TCGCSV}/tcgplayer/${CATEGORY}/groups`, TCG_HEADERS)).results;
    await captureTcg(groups).catch((err) => console.log(`[tcgplayer] capture failed: ${err.message || err}`));
    await captureCardmarket().catch((err) => console.log(`[cardmarket] capture failed: ${err.message || err}`));
  }
  await seedFromDb().catch((err) => console.log(`[tcgplayer] database seed skipped: ${err.message || err}`));
  await build();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
