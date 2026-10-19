// Cardmarket history for the Sideways price pack, from TCGGO's Cardmarket API
// (2026-10-18, Sam: "write the Cardmarket backfill from the cached TCGGO
// history"). Run:
//   node scripts/sideways/tcggo-scan.mjs                         read TCGGO into out/sideways/prices/tcggo/
//   npx tsx scripts/sideways/price-backfill-tcggo.ts            merge into the Cardmarket day files
//   npx tsx scripts/sideways/price-backfill-tcggo.ts --undo     take it all out again
//   npm run sideways:prices -- --no-fetch                        rebuild the pack
//
// What it writes, and what it does not:
//   - TCGGO gives the lowest near-mint price (cm_low) and the 30-day average
//     (avg30) in EUR. They go in the price guide's low (slot 4) and avg30
//     (slot 3) columns. There is no trend, so a default "Cardmarket trend"
//     view stays empty on these days: pick the Cardmarket low price kind.
//   - A history lists the days a price was recorded, and a card that did not
//     move is not listed again. A price is carried across the days between
//     its listings, and past the last one up to 2026-10-16 when the card's
//     last listing is recent or still equals its price now (current-check.json
//     from the scan). A card no longer listed stops at its last listing.
//     avg30 is never carried: only its recorded days.
//   - It never writes from 2026-10-17 on (those days are the guide's own),
//     and never over a day file that already holds the card.
//   - Day files it creates say source "tcggo"; --undo removes exactly those
//     files, and the rows it added to any other file (listed in `tcggo`).
import { existsSync, readdirSync, readFileSync, unlinkSync, writeFileSync, mkdirSync } from "fs";
import { join } from "path";

const OUT = join(process.cwd(), "out", "sideways");
const CM_DIR = join(OUT, "prices", "cardmarket");
const SRC = join(OUT, "prices", "tcggo");
const LAST_DAY = "2026-10-16";
const CM_ROW = 12;
const NEAR = 0.011;

type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const readJson = (path: string): Json => JSON.parse(readFileSync(path, "utf8"));
const writeJson = (path: string, value: unknown) => writeFileSync(path, JSON.stringify(value));
const cents = (v: unknown): number | null => {
  const n = Number(v);
  return v === null || v === undefined || !Number.isFinite(n) || n <= 0 ? null : Math.round(n * 100);
};
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

function undo() {
  let files = 0;
  let rows = 0;
  for (const f of readdirSync(CM_DIR).filter((n) => /^\d{4}-\d{2}-\d{2}\.json$/.test(n))) {
    const path = join(CM_DIR, f);
    const snap = readJson(path);
    if (snap.source === "tcggo") {
      rows += Object.keys(snap.rows || {}).length;
      unlinkSync(path);
      files += 1;
    } else if (Array.isArray(snap.tcggo)) {
      for (const id of snap.tcggo) if (snap.rows[id]) { delete snap.rows[id]; rows += 1; }
      delete snap.tcggo;
      writeJson(path, snap);
    }
  }
  console.log(`[tcggo] undone: ${rows} rows out, ${files} day files it had created removed`);
}

function main() {
  if (process.argv.includes("--undo")) return undo();
  const cardsFile = join(SRC, "cards.json");
  if (!existsSync(cardsFile)) throw new Error("run scripts/sideways/tcggo-scan.mjs first");
  mkdirSync(CM_DIR, { recursive: true });
  const cards: Json[] = readJson(cardsFile);
  const checkFile = join(SRC, "current-check.json");
  const now = new Map<number, number | null>();
  if (existsSync(checkFile)) for (const r of readJson(checkFile)) now.set(r.id, r.nowLow);

  // day -> cardmarket id -> row
  const byDay = new Map<string, Map<string, (number | null)[]>>();
  let cardsWith = 0;
  let carried = 0;
  for (const c of cards) {
    const file = join(SRC, "history", `${c.id}.json`);
    if (!c.cm || !existsSync(file)) continue;
    const hist = readJson(file);
    const days = Object.keys(hist).sort().filter((d) => d <= LAST_DAY);
    if (!days.length) continue;
    const lastAll = Object.keys(hist).sort().at(-1) as string;
    const lastLow = hist[lastAll]?.cm_low;
    const nowLow = now.get(c.id);
    const stillSo = lastAll >= "2026-10-15" || (nowLow != null && lastLow != null && Math.abs(Number(nowLow) - Number(lastLow)) < NEAR);
    const end = stillSo ? LAST_DAY : (days.at(-1) as string);
    let low: number | null = null;
    cardsWith += 1;
    for (let d = days[0]; d <= end; d = addDays(d, 1)) {
      const rec = hist[d];
      let avg30: number | null = null;
      if (rec) {
        const l = cents(rec.cm_low);
        if (l !== null) low = l;
        avg30 = cents(rec.avg30);
      } else carried += 1;
      if (low === null && avg30 === null) continue;
      if (!byDay.has(d)) byDay.set(d, new Map());
      const row: (number | null)[] = Array(CM_ROW).fill(null);
      row[3] = avg30;
      row[4] = low;
      byDay.get(d)!.set(String(c.cm), row);
    }
  }

  let added = 0;
  let created = 0;
  let kept = 0;
  for (const [d, rows] of [...byDay].sort(([a], [b]) => a.localeCompare(b))) {
    const path = join(CM_DIR, `${d}.json`);
    const snap = existsSync(path) ? readJson(path) : { source: "tcggo", asOf: d, rows: {} };
    if (!existsSync(path)) created += 1;
    const marked = new Set<string>(snap.tcggo || (snap.source === "tcggo" ? Object.keys(snap.rows) : []));
    for (const [id, row] of rows) {
      if (snap.rows[id] && !marked.has(id)) { kept += 1; continue; }
      snap.rows[id] = row;
      marked.add(id);
      added += 1;
    }
    if (snap.source !== "tcggo") snap.tcggo = [...marked];
    writeJson(path, snap);
  }
  console.log(`[tcggo] ${cardsWith} cards, ${added} rows written (${carried} of them carried), ${created} new day files, ${kept} rows kept their own price. Rebuild: npm run sideways:prices -- --no-fetch`);
}

main();
