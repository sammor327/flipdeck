// Reads every Riftbound card and its daily price history from TCGGO's
// Cardmarket API (RapidAPI) into out/sideways/prices/tcggo/. Read-only and
// resumable: a card whose history file exists is skipped (--refresh to redo).
// Needs TCGGO_GATEWAY_URL (the API host) and TCGGO_RAPIDAPI_KEY in .env.local.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

for (const f of [".env.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const HOST = String(process.env.TCGGO_GATEWAY_URL || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
const KEY = process.env.TCGGO_RAPIDAPI_KEY;
if (!HOST || !KEY) throw new Error("TCGGO_GATEWAY_URL and TCGGO_RAPIDAPI_KEY must be set in .env.local");

const OUT = join(process.cwd(), "out", "sideways", "prices", "tcggo");
const HIST = join(OUT, "history");
mkdirSync(HIST, { recursive: true });
const refresh = process.argv.includes("--refresh");
let requests = 0;
let remaining = null;

async function api(path) {
  for (let attempt = 0; attempt < 5; attempt++) {
    requests++;
    const r = await fetch(`https://${HOST}${path}`, { headers: { "x-rapidapi-key": KEY, "x-rapidapi-host": HOST } });
    remaining = r.headers.get("x-ratelimit-requests-remaining") ?? remaining;
    if (r.ok) return r.json();
    if (r.status === 429 || r.status >= 500) { await new Promise((s) => setTimeout(s, 1500 * (attempt + 1))); continue; }
    throw new Error(`${r.status} ${path}`);
  }
  throw new Error(`gave up ${path}`);
}

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const item = items[i++]; await fn(item); } }));
}

// 1. every card
const cardsFile = join(OUT, "cards.json");
let cards;
if (existsSync(cardsFile) && !refresh) cards = JSON.parse(readFileSync(cardsFile, "utf8"));
else {
  const first = await api("/riftbound/cards?page=1");
  const pages = first.paging?.total || 1;
  const byPage = { 1: first.data };
  await pool(Array.from({ length: pages - 1 }, (_, k) => k + 2), 6, async (pg) => { byPage[pg] = (await api(`/riftbound/cards?page=${pg}`)).data; });
  cards = [];
  for (let pg = 1; pg <= pages; pg++) for (const c of byPage[pg] || []) {
    cards.push({
      id: c.id, name: c.name, code: c.card_code_number, rarity: c.rarity, type: c.type,
      cm: c.cardmarket_id, tcg: c.tcgplayer_id, set: c.episode?.code || null, episode: c.episode?.name || null,
    });
  }
  writeFileSync(cardsFile, JSON.stringify(cards));
}
console.log(`[tcggo] ${cards.length} cards`);

// 2. each card's history, every page
let done = 0, skipped = 0, failed = 0;
await pool(cards, 6, async (c) => {
  const file = join(HIST, `${c.id}.json`);
  if (existsSync(file) && !refresh) { skipped++; return; }
  try {
    const days = {};
    let pg = 1, total = 1;
    do {
      const j = await api(`/riftbound/cards/${c.id}/history-prices?page=${pg}`);
      Object.assign(days, j.data || {});
      total = j.paging?.total || 1;
      pg++;
    } while (pg <= total);
    writeFileSync(file, JSON.stringify(days));
    done++;
    if (done % 100 === 0) console.log(`[tcggo] ${done} cards fetched, ${requests} requests, ${remaining} left today`);
  } catch (e) { failed++; console.log(`[tcggo] ${c.id} ${c.name}: ${e.message}`); }
});
console.log(`[tcggo] done: ${done} fetched, ${skipped} cached, ${failed} failed, ${requests} requests, ${remaining} left today`);
