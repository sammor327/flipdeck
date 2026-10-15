// Make Riftbound REAL: import the actual card catalog and real price history
// from tcgcsv.com (a daily mirror of TCGplayer's catalog + pricing).
//
//   npm run riftbound:sync              catalog + art + 8 days of history
//   npm run riftbound:sync -- --days 3  shorter backfill
//
// What it does:
//   1. Catalog — fetches every Riftbound group (set) and its single cards,
//      keeps the top TRACKED_CARDS by market price (movers among bulk commons
//      are noise), and upserts them as Cards: real name, set, collector
//      number, rarity, art URL, tcgplayerId. Demo cards that aren't real
//      products (no tcgplayerId match) are deleted — including their fake
//      price history.
//   2. History — downloads tcgcsv's daily price archives (~4MB/day, PPMd 7z)
//      for the past N days and inserts one real PricePoint per card per day
//      (market + low). Idempotent: each day's rows are replaced, not stacked.
//   3. Rebuilds each card's MarketStat so deltas/charts are live immediately.
//
// After this, the worker keeps history current via the tcgcsv provider
// (PRICE_PROVIDER_RIFTBOUND="tcgcsv") — real data end to end. Re-run this
// script after any `npm run seed` (seeding restores the demo catalog).

import { loadEnvFile } from "../env";
loadEnvFile(".env.local");
loadEnvFile();

import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync, readdirSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { prisma } from "../db";
import { recomputeStat } from "../worker/tick";
import { getPlayData, normalizeCardKey } from "./riftRegistry";

const CATEGORY = 89;
const BASE = "https://tcgcsv.com";
const TRACKED_CARDS = 200;
const HEADERS = { "User-Agent": "flipdeck/1.0 (+https://github.com/sammor327/flipdeck)" };
// tcgcsv publishes its daily snapshot around 20:00 UTC; stamp backfilled
// points there so "today's" live quote (worker) always sorts after them.
const SNAPSHOT_UTC_HOUR = 20;

interface TcgGroup {
  groupId: number;
  name: string;
  abbreviation: string;
}
interface TcgProduct {
  productId: number;
  name: string;
  imageUrl: string;
  extendedData?: { name: string; value: string }[];
}
interface TcgPrice {
  productId: number;
  lowPrice: number | null;
  marketPrice: number | null;
  subTypeName: string;
}

/** productId → preferred price row: Normal printing wins, else first seen. */
function pickBestRows(rows: TcgPrice[]): Map<number, TcgPrice> {
  const map = new Map<number, TcgPrice>();
  for (const p of rows) {
    if (p.subTypeName === "Normal" || !map.has(p.productId)) map.set(p.productId, p);
  }
  return map;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

function ext(p: TcgProduct, key: string): string | null {
  return p.extendedData?.find((d) => d.name === key)?.value ?? null;
}

async function importCatalog(): Promise<Map<number, string>> {
  const game = await prisma.game.findUnique({ where: { slug: "riftbound" } });
  if (!game) throw new Error("riftbound game row missing — run npm run seed first");

  const groups = await fetchJson<{ results: TcgGroup[] }>(`${BASE}/tcgplayer/${CATEGORY}/groups`);

  interface Candidate {
    product: TcgProduct;
    group: TcgGroup;
    marketPrice: number;
    subType: string;
  }
  const candidates: Candidate[] = [];
  for (const group of groups.results) {
    const [products, prices] = await Promise.all([
      fetchJson<{ results: TcgProduct[] }>(`${BASE}/tcgplayer/${CATEGORY}/${group.groupId}/products`),
      fetchJson<{ results: TcgPrice[] }>(`${BASE}/tcgplayer/${CATEGORY}/${group.groupId}/prices`),
    ]);
    const priceById = pickBestRows(prices.results);
    for (const product of products.results) {
      if (!ext(product, "Number")) continue; // singles only
      const row = priceById.get(product.productId);
      if (row?.marketPrice == null) continue;
      candidates.push({ product, group, marketPrice: row.marketPrice, subType: row.subTypeName });
    }
    console.log(`[sync] ${group.name}: ${products.results.length} products`);
  }

  // Tracked set = top-N by price ∪ every recent-meta staple (so a cheap but
  // heavily-played card can still surface as a mover). Play data comes from
  // Rift Registry; a fetch failure just means price-only tracking.
  const play = await getPlayData().catch(() => null);
  const cardKeyOf = (c: Candidate) =>
    normalizeCardKey(c.group.abbreviation || c.group.name.slice(0, 3), (ext(c.product, "Number") ?? "").split("/")[0]);
  const isPlayed = (c: Candidate) => !!play && play.scores.has(cardKeyOf(c));

  candidates.sort((a, b) => b.marketPrice - a.marketPrice);
  const byPrice = candidates.slice(0, TRACKED_CARDS);
  const played = candidates.filter(isPlayed);
  const seen = new Set<number>();
  const tracked = [...byPrice, ...played].filter((c) => !seen.has(c.product.productId) && seen.add(c.product.productId));
  console.log(
    `[sync] tracking ${tracked.length}: top ${byPrice.length} by price + ${played.length} recent-meta staples` +
      (play ? ` (events: ${play.events.join(", ") || "none"})` : " (registry unavailable)")
  );

  // productId → cardId, upserting real cards.
  const idByProduct = new Map<number, string>();
  for (const { product, group, subType } of tracked) {
    const tcgplayerId = String(product.productId);
    const data = {
      gameId: game.id,
      name: product.name,
      setName: group.name,
      setCode: group.abbreviation || group.name.slice(0, 3).toUpperCase(),
      collectorNumber: (ext(product, "Number") ?? "").split("/")[0] || "?",
      rarity: ext(product, "Rarity") ?? "Unknown",
      // Many chase cards (showcase/alt-art) only exist foil.
      finish: subType === "Foil" ? "foil" : "nonfoil",
      language: "EN",
      imageUrl: product.imageUrl.replace("_200w", "_400w"),
      tcgplayerId,
    };
    const existing = await prisma.card.findFirst({ where: { gameId: game.id, tcgplayerId } });
    const card = existing
      ? await prisma.card.update({ where: { id: existing.id }, data })
      : await prisma.card.create({ data });
    idByProduct.set(product.productId, card.id);
  }

  // Remove cards that aren't real tracked products (the fictional demo set,
  // or cards that fell out of the tracked tier). Cascades their history.
  const stale = await prisma.card.deleteMany({
    where: { gameId: game.id, id: { notIn: [...idByProduct.values()] } },
  });
  console.log(`[sync] catalog: ${idByProduct.size} real cards upserted, ${stale.count} stale/demo cards removed`);
  return idByProduct;
}

async function backfill(idByProduct: Map<number, string>, days: number): Promise<void> {
  const { cmd } = await import("7zip-min");
  const work = join(tmpdir(), "flipdeck-tcgcsv");
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });

  for (let ago = days; ago >= 1; ago--) {
    const d = new Date(Date.now() - ago * 24 * 3600 * 1000);
    const stamp = d.toISOString().slice(0, 10);
    const url = `${BASE}/archive/tcgplayer/prices-${stamp}.ppmd.7z`;
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(120000) });
      if (!res.ok) {
        console.log(`[sync] ${stamp}: archive HTTP ${res.status} — skipping day`);
        continue;
      }
      const archive = join(work, `prices-${stamp}.7z`);
      writeFileSync(archive, Buffer.from(await res.arrayBuffer()));

      // Extract the whole day (archive paths are Windows-style inside, so
      // path wildcards are unreliable cross-platform; the full extract is
      // only ~60MB and is deleted right after).
      const out = join(work, stamp);
      await new Promise<void>((resolve, reject) =>
        cmd(["x", archive, `-o${out}`, "-y"], (err) => (err ? reject(err) : resolve()))
      );

      const catDir = join(out, stamp, String(CATEGORY));
      if (!existsSync(catDir)) {
        console.log(`[sync] ${stamp}: no category ${CATEGORY} data in archive`);
        continue;
      }

      const capturedAt = new Date(`${stamp}T${String(SNAPSHOT_UTC_HOUR).padStart(2, "0")}:00:00Z`);
      const rows: { cardId: string; marketplace: string; condition: string; priceType: string; price: number; currency: string; capturedAt: Date }[] = [];
      for (const groupId of readdirSync(catDir)) {
        const priceFile = join(catDir, groupId, "prices");
        if (!existsSync(priceFile)) continue;
        const day = JSON.parse(readFileSync(priceFile, "utf8")) as { results: TcgPrice[] };
        // Same printing preference as the live provider: Normal, else the
        // product's only printing (chase cards are often foil-only).
        for (const p of pickBestRows(day.results).values()) {
          const cardId = idByProduct.get(p.productId);
          if (!cardId) continue;
          if (p.marketPrice != null) rows.push({ cardId, marketplace: "tcgplayer", condition: "NM", priceType: "market", price: p.marketPrice, currency: "USD", capturedAt });
          if (p.lowPrice != null) rows.push({ cardId, marketplace: "tcgplayer", condition: "NM", priceType: "low", price: p.lowPrice, currency: "USD", capturedAt });
        }
      }

      // Idempotent per day: replace rather than stack.
      await prisma.pricePoint.deleteMany({ where: { cardId: { in: [...idByProduct.values()] }, capturedAt } });
      await prisma.pricePoint.createMany({ data: rows });
      console.log(`[sync] ${stamp}: ${rows.length} real price points`);
      rmSync(out, { recursive: true, force: true });
      rmSync(archive, { force: true });
    } catch (err) {
      console.log(`[sync] ${stamp}: backfill failed (${err}) — continuing`);
    }
  }
  rmSync(work, { recursive: true, force: true });
}

async function main() {
  const daysArg = process.argv.indexOf("--days");
  const days = daysArg >= 0 ? Math.max(0, Number(process.argv[daysArg + 1]) || 0) : 8;

  const idByProduct = await importCatalog();
  if (days > 0) await backfill(idByProduct, days);

  console.log("[sync] rebuilding market stats…");
  const now = new Date();
  for (const cardId of idByProduct.values()) await recomputeStat(cardId, now);

  console.log(`[sync] done — ${idByProduct.size} cards on real TCGplayer data (via tcgcsv.com)`);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error("[sync] fatal:", e);
  await prisma.$disconnect();
  process.exit(1);
});
