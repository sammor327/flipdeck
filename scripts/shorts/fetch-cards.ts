// Fetch real card art into a shorts batch's `card art/` folder.
//
//   npx tsx scripts/shorts/fetch-cards.ts "<batch dir>" <slug=Card Name> ...
//   npx tsx scripts/shorts/fetch-cards.ts "video review/7-29 WPEP57 Short Editing" \
//     "swain=Swain - Visionary" "mtg-splinter-twin=mtg:Splinter Twin"
//
// Riftbound art comes from tcgcsv.com's mirror of the TCGplayer catalog
// (category 89), same source as scripts/twos/sync-cards.ts. A name prefixed
// `mtg:` is fetched from Scryfall instead — the pod constantly reaches for
// Magic comparisons ("AKA lingering souls", "that's just Splinter Twin"), and
// those cuts want the actual Magic card on screen.
//
// A name that resolves to nothing is reported loudly at the end rather than
// silently skipped: a missing card means an insert renders empty.
import { mkdirSync, writeFileSync } from "fs";
import path from "path";

const CATEGORY = 89;
const BASE = `https://tcgcsv.com/tcgplayer/${CATEGORY}`;
// tcgcsv and the TCGplayer CDN both reject the default undici user-agent.
const HEADERS = { "User-Agent": "flipdeck/1.0 (+https://github.com/sammor327/flipdeck)" };

interface Product {
  productId: number;
  name: string;
  imageUrl: string;
  extendedData?: { name: string; value: string }[];
  setCode?: string;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

const ext = (p: Product, key: string) =>
  p.extendedData?.find((d) => d.name === key)?.value ?? "";
const baseName = (name: string) => name.replace(/\s*\([^)]*\)\s*/g, " ").trim();
const norm = (s: string) => s.toLowerCase().replace(/['’]/g, "").replace(/\s+/g, " ").trim();

/** Prefer the plain printing over Signature/Overnumbered/Alternate Art promos. */
function rank(p: Product): number {
  const n = p.name;
  if (!/\(/.test(n)) return 0;
  if (/\(Signature\)/.test(n)) return 1;
  if (/\(Overnumbered\)/.test(n)) return 2;
  if (/\(Alternate Art\)/.test(n)) return 3;
  return 4;
}

async function main() {
  const [batchDir, ...wants] = process.argv.slice(2);
  if (!batchDir || !wants.length)
    throw new Error('usage: fetch-cards.ts "<batch dir>" <slug=Card Name>...');

  const artDir = path.join(batchDir, "card art");
  mkdirSync(artDir, { recursive: true });

  // Lazy: an mtg-only run shouldn't pull the whole Riftbound catalog.
  let catalog: Product[] | null = null;
  const riftboundCatalog = async (): Promise<Product[]> => {
    if (catalog) return catalog;
    console.log("fetching Riftbound catalog…");
    const groups = (
      await fetchJson<{ results: { groupId: number; abbreviation: string }[] }>(`${BASE}/groups`)
    ).results;
    const products: Product[] = [];
    for (const g of groups) {
      const r = await fetchJson<{ results: Product[] }>(`${BASE}/${g.groupId}/products`);
      for (const p of r.results) products.push({ ...p, setCode: g.abbreviation });
    }
    console.log(`  ${products.length} products across ${groups.length} sets`);
    catalog = products;
    return catalog;
  };

  const missing: string[] = [];
  for (const want of wants) {
    const eq = want.indexOf("=");
    const slug = want.slice(0, eq);
    const name = want.slice(eq + 1);

    if (name.startsWith("mtg:")) {
      const card = name.slice(4);
      // Scryfall rejects the default undici user-agent too, and wants a normal
      // png rather than the border-cropped art crop.
      const res = await fetch(
        `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(card)}`,
        { headers: HEADERS, signal: AbortSignal.timeout(30000) }
      );
      if (!res.ok) {
        missing.push(`${slug} (mtg:${card}) — HTTP ${res.status}`);
        continue;
      }
      const j = (await res.json()) as {
        name: string;
        set: string;
        collector_number: string;
        image_uris?: { png?: string; large?: string };
        card_faces?: { image_uris?: { png?: string; large?: string } }[];
      };
      const img = j.image_uris ?? j.card_faces?.[0]?.image_uris;
      const url = img?.png ?? img?.large;
      if (!url) {
        missing.push(`${slug} (mtg:${card}) — no image`);
        continue;
      }
      const art = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(30000) });
      if (!art.ok) {
        missing.push(`${slug} (mtg:${card}) — art HTTP ${art.status}`);
        continue;
      }
      const file = `${slug}.${url.endsWith(".png") ? "png" : "jpg"}`;
      writeFileSync(path.join(artDir, file), Buffer.from(await art.arrayBuffer()));
      console.log(`  ${slug.padEnd(22)} ${j.name}  [MTG ${j.set.toUpperCase()} ${j.collector_number}]`);
      continue;
    }

    // exact base-name match first, then a prefix match so "Swain" finds
    // "Swain - Visionary" without needing the subtitle spelled out
    const products = await riftboundCatalog();
    let hits = products.filter((p) => norm(baseName(p.name)) === norm(name));
    if (!hits.length)
      hits = products.filter((p) => norm(baseName(p.name)).startsWith(`${norm(name)} -`));
    const hit = [...hits].sort(
      (a, b) => rank(a) - rank(b) || ext(a, "Number").localeCompare(ext(b, "Number"))
    )[0];
    if (!hit) {
      missing.push(`${slug} (${name})`);
      continue;
    }
    // The catalog hands back a 200px thumbnail; the CDN usually serves the same
    // product at 1000px on the _in_1000x1000 suffix. Some printings 403 on that
    // rewrite, so fall back to the catalog URL rather than dropping the card.
    const hiRes = hit.imageUrl.replace(/_\d+w\.jpg$/, "_in_1000x1000.jpg");
    let res = await fetch(hiRes, { headers: HEADERS, signal: AbortSignal.timeout(30000) });
    if (!res.ok && hiRes !== hit.imageUrl) {
      console.log(`  ${slug.padEnd(22)} hi-res ${res.status}, falling back to catalog image`);
      res = await fetch(hit.imageUrl, { headers: HEADERS, signal: AbortSignal.timeout(30000) });
    }
    if (!res.ok) {
      missing.push(`${slug} (${name}) — art HTTP ${res.status}`);
      continue;
    }
    writeFileSync(path.join(artDir, `${slug}.jpg`), Buffer.from(await res.arrayBuffer()));
    console.log(
      `  ${slug.padEnd(22)} ${baseName(hit.name)}  [${hit.setCode} ${ext(hit, "Number")}]  ${ext(hit, "Card Type")}`
    );
  }

  if (missing.length) {
    console.log(`\n${missing.length} UNRESOLVED — fix these before rendering inserts:`);
    for (const m of missing) console.log(`  - ${m}`);
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
