// Vendor the real card art the Cube graphics reference.
//
//   npx tsx scripts/cube/sync-cards.ts
//
// Same source and approach as scripts/twos/sync-cards.ts: tcgcsv.com's mirror of
// the TCGplayer catalog (category 89). Queried directly rather than through the
// database, because riftbound:sync only keeps the top 200 cards by market price
// and most of what an explainer wants (Blood Rush, Petal Pixie, the battlefields)
// are bulk commons that never make that cut.
//
// Writes public/cube-cards/<slug>.jpg plus src/remotion/cube/cards.generated.ts.
// Art is vendored, like public/brand, so a render never depends on a live CDN.
import { mkdirSync, writeFileSync } from "fs";
import path from "path";

const CATEGORY = 89;
const BASE = `https://tcgcsv.com/tcgplayer/${CATEGORY}`;
// tcgcsv and the TCGplayer CDN both reject the default undici user-agent.
const HEADERS = { "User-Agent": "flipdeck/1.0 (+https://github.com/sammor327/flipdeck)" };
const ART_DIR = path.join(process.cwd(), "public", "cube-cards");
const GENERATED = path.join(process.cwd(), "src", "remotion", "cube", "cards.generated.ts");

type CardType = "Legend" | "Champion Unit" | "Unit" | "Spell" | "Gear" | "Battlefield" | "Rune" | "Token Unit";

interface Want {
  slug: string;
  /** Exact product name, minus any parenthetical printing suffix. */
  name: string;
  type?: CardType;
}

/**
 * Every card the graphics show. Kept in one list so a card that stops resolving
 * is a loud failure here rather than a silent gap in a render.
 */
const WANTED: Want[] = [
  // The three legends Vendetta added, for the overlap graphic.
  { slug: "akali", name: "Akali - Rogue Assassin", type: "Legend" },
  { slug: "kennen", name: "Kennen - Heart of the Tempest", type: "Legend" },
  { slug: "jayce", name: "Jayce - Defender of Tomorrow", type: "Legend" },

  // The two swaps the change-log graphic quotes, in and out.
  { slug: "lillia", name: "Lillia - Bashful Bloom", type: "Legend" },
  { slug: "nasus", name: "Nasus - Curator of the Sands", type: "Legend" },
  { slug: "vex", name: "Vex - Gloomist", type: "Legend" },
  { slug: "yasuo", name: "Yasuo - Unforgiven", type: "Legend" },

  // "This is what a legend card looks like" on the pack-recipe graphic.
  { slug: "sett", name: "Sett - The Boss", type: "Legend" },

  // One recognisable top-end card per domain, for the title fan.
  { slug: "volibear", name: "Volibear - Furious", type: "Champion Unit" },
  { slug: "master-yi", name: "Master Yi - Unstoppable", type: "Champion Unit" },
  { slug: "time-warp", name: "Time Warp" },
  { slug: "elder-dragon", name: "Elder Dragon" },
  { slug: "baron-nashor", name: "Baron Nashor" },
  { slug: "the-ruination", name: "The Ruination" },

  // The singleton examples the script names.
  { slug: "blood-rush", name: "Blood Rush" },
  { slug: "petal-pixie", name: "Petal Pixie" },

  // Battlefields are landscape cards, which is worth showing a new player.
  { slug: "hall-of-legends", name: "Hall of Legends", type: "Battlefield" },
  { slug: "dragon-roost", name: "Dragon Roost", type: "Battlefield" },

  // Signature spells, so "signature" is a thing you have actually seen. Both are
  // in the box post-Vendetta: the launch update cut Alpha Strike, Curtain Call,
  // Noxian Guillotine, Fox Fire, Last Breath, Shadow and Bullet Time, so none of
  // those belong in an explainer built on the current list.
  { slug: "icathian-rain", name: "Icathian Rain" },
  { slug: "dominus", name: "Dominus" },
];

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

function ext(p: Product, key: string): string {
  return p.extendedData?.find((d) => d.name === key)?.value ?? "";
}

/** Product name minus its printing suffix: "Yasuo - Windrider (Metal)" → base. */
function baseName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*/g, " ").trim();
}

const norm = (s: string) => s.toLowerCase().replace(/['’]/g, "").replace(/\s+/g, " ").trim();

/**
 * Prefer the plain printing. Alternate arts, Signature, Overnumbered, Metal and
 * Prize Wall variants are the same art or a promo frame, and the clean base card
 * is what belongs in an explainer.
 */
function rank(p: Product): number {
  const n = p.name;
  if (!/\(/.test(n)) return 0;
  if (/\(Signature\)/.test(n)) return 1;
  if (/\(Overnumbered\)/.test(n)) return 2;
  if (/\(Alternate Art\)/.test(n)) return 3;
  return 4;
}

function pick(candidates: Product[]): Product | null {
  if (!candidates.length) return null;
  return [...candidates].sort(
    (a, b) => rank(a) - rank(b) || ext(a, "Number").localeCompare(ext(b, "Number"))
  )[0];
}

async function downloadArt(p: Product, slug: string): Promise<string> {
  // The catalog hands back a 200px thumbnail; the CDN serves the same product at
  // 1000px on the _in_1000x1000 suffix, which is what a card rendered 300 to
  // 600px wide actually needs.
  const url = p.imageUrl.replace(/_\d+w\.jpg$/, "_in_1000x1000.jpg");
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${slug}: art HTTP ${res.status} (${url})`);
  const bytes = Buffer.from(await res.arrayBuffer());
  const file = `${slug}.jpg`;
  writeFileSync(path.join(ART_DIR, file), bytes);
  return file;
}

async function main() {
  mkdirSync(ART_DIR, { recursive: true });

  console.log("fetching Riftbound catalog…");
  const groups = (await fetchJson<{ results: { groupId: number; abbreviation: string }[] }>(`${BASE}/groups`)).results;
  const products: Product[] = [];
  for (const g of groups) {
    const r = await fetchJson<{ results: Product[] }>(`${BASE}/${g.groupId}/products`);
    for (const p of r.results) products.push({ ...p, setCode: g.abbreviation });
  }
  console.log(`  ${products.length} products across ${groups.length} sets`);

  const resolved: { slug: string; product: Product }[] = [];
  const missing: string[] = [];

  for (const want of WANTED) {
    const hit = pick(
      products.filter(
        (p) => norm(baseName(p.name)) === norm(want.name) && (!want.type || ext(p, "Card Type") === want.type)
      )
    );
    if (hit) resolved.push({ slug: want.slug, product: hit });
    else missing.push(`${want.slug} (${want.name}${want.type ? `, ${want.type}` : ""})`);
  }

  console.log(`downloading ${resolved.length} card images…`);
  const entries: string[] = [];
  for (const { slug, product } of resolved) {
    const file = await downloadArt(product, slug);
    const name = baseName(product.name);
    const type = ext(product, "Card Type");
    console.log(`  ${slug.padEnd(18)} ${name.padEnd(34)} [${product.setCode} ${ext(product, "Number")}]  ${type}`);
    entries.push(
      `  "${slug}": { name: ${JSON.stringify(name)}, type: ${JSON.stringify(type)}, ` +
        `energy: ${JSON.stringify(ext(product, "Energy Cost"))}, power: ${JSON.stringify(ext(product, "Power Cost"))}, ` +
        `domain: ${JSON.stringify(ext(product, "Domain"))}, ` +
        `set: ${JSON.stringify(product.setCode ?? "")}, number: ${JSON.stringify(ext(product, "Number"))}, ` +
        `file: ${JSON.stringify(file)} },`
    );
  }

  writeFileSync(
    GENERATED,
    `// GENERATED by scripts/cube/sync-cards.ts. Do not edit by hand.\n` +
      `// Real Riftbound card art vendored to public/cube-cards/ from tcgcsv.com\n` +
      `// (TCGplayer catalog mirror, category ${CATEGORY}).\n\n` +
      `export interface CubeCard {\n  name: string;\n  type: string;\n` +
      `  /** Cost, straight off the catalog. Empty for legends and battlefields. */\n` +
      `  energy: string;\n  power: string;\n  domain: string;\n` +
      `  set: string;\n  number: string;\n  /** Filename under public/cube-cards/ */\n  file: string;\n}\n\n` +
      `export const CUBE_CARDS: Record<string, CubeCard> = {\n${entries.join("\n")}\n};\n\n` +
      `export type CubeCardSlug = keyof typeof CUBE_CARDS;\n`,
    "utf8"
  );

  console.log(`\nwrote ${path.relative(process.cwd(), GENERATED)}`);
  if (missing.length) {
    console.log(`\n${missing.length} unresolved. Graphics fall back to a text plate for these:`);
    for (const m of missing) console.log(`  - ${m}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
