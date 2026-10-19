// TCGplayer history from the Wayback Machine, for the Sideways Studio price
// pack (2026-10-17, Sam: "use sites like the wayback machine to pull data").
//
//   npx tsx scripts/sideways/price-backfill-wayback.ts          fetch and merge
//   npx tsx scripts/sideways/price-backfill-wayback.ts --undo   take it all out again
//
// then rebuild the pack: npm run sideways:prices -- --no-fetch
//
// tcgcsv's Riftbound price files were never archived, but the Wayback
// Machine holds some copies of the feed behind TCGplayer's own price charts
// (infinite-api.tcgplayer.com/price/history/<productId>/detailed?range=quarter):
// 30 buckets about 3 days apart, each with the market price per printing and
// condition. On 2026-10-17 that was 36 copies for 32 Riftbound products, 22
// of them cards in the pack (mostly Showcase and Epic chase cards).
//
// The rules:
//   - the Near Mint market price of the printing the pack prices (Normal, or
//     Foil for a foil-only product); where two copies cover a day, the newer
//   - a day that already has a price for the product keeps it: tcgcsv and
//     FlipDeck's database win
//   - nothing from yesterday (UTC) on, so a day file never exists before the
//     daily capture has had its chance at that day
//   - every row it adds is listed in its day file's `wayback` list, and a day
//     file it had to create says source "wayback", so --undo takes out
//     exactly what it put in
//   - the copies are kept under out/sideways/prices/wayback/, so a re-run
//     only downloads copies the archive has gained since

import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "fs";
import { join } from "path";
import { gunzipSync } from "zlib";

const OUT = join(process.cwd(), "out", "sideways");
const TCG_DIR = join(OUT, "prices", "tcgplayer");
const CACHE = join(OUT, "prices", "wayback");
const PACK = join(OUT, "riftbound-prices.json");

const CDX = "https://web.archive.org/cdx/search/cdx";
const FEED = "infinite-api.tcgplayer.com/price/history/";
const HEADERS = { "User-Agent": "flipdeck/1.0 (+https://github.com/sammor327/flipdeck)" };

type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any

const readJson = (path: string): Json => JSON.parse(readFileSync(path, "utf8"));
const writeJson = (path: string, value: unknown) => writeFileSync(path, JSON.stringify(value));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const cents = (v: unknown): number | null => {
  const n = Number(v);
  return v === null || v === undefined || !Number.isFinite(n) || n <= 0 ? null : Math.round(n * 100);
};

// The archive answers "Temporarily Offline" as an HTML page now and then:
// wait and ask again.
async function archiveGet(url: string, expect = /^\s*[[{]/, tries = 5): Promise<Buffer> {
  for (let i = 1; ; i += 1) {
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(180000) });
      const body = Buffer.from(await res.arrayBuffer());
      const text = body[0] === 0x1f && body[1] === 0x8b ? gunzipSync(body) : body;
      if (res.ok && expect.test(text.subarray(0, 64).toString("utf8"))) return text;
      throw new Error(`HTTP ${res.status}${res.ok ? ", not what was asked for" : ""}`);
    } catch (err) {
      if (i >= tries) throw new Error(`${url}: ${(err as Error).message}`);
      await sleep(15000 * i);
    }
  }
}

async function captures(ids: Set<string>) {
  const base = `${CDX}?url=${FEED}&matchType=prefix`;
  const pages = Number(String(await archiveGet(`${base}&showNumPages=true`, /^\s*\d+\s*$/)).trim());
  const found: { ts: string; url: string; pid: string }[] = [];
  for (let page = 0; page < pages; page += 1) {
    const rows: string[][] = JSON.parse(String(await archiveGet(`${base}&output=json&fl=timestamp,original,statuscode&page=${page}`)));
    for (const [ts, url, status] of rows.slice(1)) {
      const pid = (url.match(/history\/(\d+)\//) || [])[1];
      if (status === "200" && pid && ids.has(pid)) found.push({ ts, url, pid });
    }
  }
  return found;
}

function undo() {
  let files = 0;
  let rows = 0;
  for (const f of readdirSync(TCG_DIR).filter((n) => /^\d{4}-\d{2}-\d{2}\.json$/.test(n))) {
    const path = join(TCG_DIR, f);
    const snap = readJson(path);
    if (snap.source === "wayback") {
      rows += Object.keys(snap.rows || {}).length;
      unlinkSync(path);
      files += 1;
    } else if (Array.isArray(snap.wayback)) {
      for (const pid of snap.wayback) if (snap.rows[pid]) { delete snap.rows[pid]; rows += 1; }
      delete snap.wayback;
      writeJson(path, snap);
    }
  }
  console.log(`[wayback] undone: ${rows} rows out, ${files} day files it had created removed`);
}

async function main() {
  if (!existsSync(TCG_DIR)) throw new Error(`no ${TCG_DIR}: run npm run sideways:prices first`);
  if (process.argv.includes("--undo")) return undo();
  if (!existsSync(PACK)) throw new Error(`no ${PACK}: run npm run sideways:prices first`);
  mkdirSync(CACHE, { recursive: true });

  const products = new Map<string, Json>(readJson(PACK).products.map((p: Json) => [String(p.id), p]));
  const list = await captures(new Set(products.keys()));
  console.log(`[wayback] ${list.length} archived copies of TCGplayer's price chart for ${new Set(list.map((c) => c.pid)).size} cards in the pack`);

  // pid -> day -> [cents, copy timestamp]
  const prices = new Map<string, Map<string, [number, string]>>();
  for (const c of list) {
    const file = join(CACHE, `${c.pid}-${c.ts}.json`);
    let feed: Json;
    if (existsSync(file)) feed = readJson(file).feed;
    else {
      feed = JSON.parse(String(await archiveGet(`https://web.archive.org/web/${c.ts}id_/${c.url}`)));
      writeJson(file, { ts: c.ts, url: c.url, feed });
      await sleep(1500);
    }
    const p = products.get(c.pid)!;
    const want = p.foil ? "Foil" : "Normal";
    const sku = (feed.result || []).find((r: Json) => r.variant === want && r.condition === "Near Mint" && (!r.language || r.language === "English"));
    if (!sku) {
      console.log(`[wayback] ${p.name} (${c.pid}) ${c.ts.slice(0, 8)}: no Near Mint ${want} in this copy, skipped`);
      continue;
    }
    if (!prices.has(c.pid)) prices.set(c.pid, new Map());
    const days = prices.get(c.pid)!;
    for (const b of sku.buckets || []) {
      const v = cents(b.marketPrice);
      const d = String(b.bucketStartDate || "").slice(0, 10);
      if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
      const had = days.get(d);
      if (!had || had[1] < c.ts) days.set(d, [v, c.ts]);
    }
  }

  const cutoff = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const byDay = new Map<string, Map<string, number>>();
  for (const [pid, days] of prices) {
    for (const [d, [v]] of days) {
      if (d >= cutoff) continue;
      if (!byDay.has(d)) byDay.set(d, new Map());
      byDay.get(d)!.set(pid, v);
    }
  }

  let added = 0;
  let kept = 0;
  let created = 0;
  const perCard = new Map<string, string[]>();
  for (const [d, rowsIn] of [...byDay].sort(([a], [b]) => a.localeCompare(b))) {
    const path = join(TCG_DIR, `${d}.json`);
    const snap = existsSync(path) ? readJson(path) : { source: "wayback", asOf: d, rows: {} };
    if (!existsSync(path)) created += 1;
    const marked = new Set<string>(snap.wayback || (snap.source === "wayback" ? Object.keys(snap.rows) : []));
    let changed = false;
    for (const [pid, v] of rowsIn) {
      if (snap.rows[pid] && !marked.has(pid)) { kept += 1; continue; }
      // [market, low, printing, mid]: the chart feed has no listing prices.
      snap.rows[pid] = [v, null, products.get(pid)!.foil ? "F" : "N", null];
      marked.add(pid);
      changed = true;
      added += 1;
      if (!perCard.has(pid)) perCard.set(pid, []);
      perCard.get(pid)!.push(d);
    }
    if (!changed) continue;
    if (snap.source !== "wayback") snap.wayback = [...marked];
    writeJson(path, snap);
  }

  for (const [pid, days] of [...perCard].sort((a, b) => products.get(a[0])!.name.localeCompare(products.get(b[0])!.name))) {
    const p = products.get(pid)!;
    console.log(`[wayback] ${p.name} ${p.set}${p.variant ? ` ${p.variant}` : ""} (${pid}): ${days.length} days, ${days[0]} to ${days[days.length - 1]}`);
  }
  console.log(`[wayback] ${added} prices written (${created} new day files), ${kept} days kept their own price. Rebuild: npm run sideways:prices -- --no-fetch`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
