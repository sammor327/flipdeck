// Vendor the real card art the Promising Future graphics reference.
//
//   npx tsx scripts/pfuture/sync-cards.ts
//
// Same source and shape as scripts/twos/sync-cards.ts: tcgcsv.com's mirror of
// the TCGplayer catalog (category 89), queried directly because half of these
// cards are bulk commons that never crack riftbound:sync's top-200 cut.
//
// Writes public/pf-cards/<slug>.jpg plus src/remotion/pfuture/cards.generated.ts.
// Cards the catalog can't resolve yet (Vendetta previews) are reported and the
// graphics fall back to text plates for them.
import { mkdirSync, writeFileSync } from "fs";
import path from "path";

const CATEGORY = 89;
const BASE = `https://tcgcsv.com/tcgplayer/${CATEGORY}`;
// tcgcsv and the TCGplayer CDN both reject the default undici user-agent.
const HEADERS = { "User-Agent": "flipdeck/1.0 (+https://github.com/sammor327/flipdeck)" };
const ART_DIR = path.join(process.cwd(), "public", "pf-cards");
const GENERATED = path.join(process.cwd(), "src", "remotion", "pfuture", "cards.generated.ts");

type CardType = "Legend" | "Champion Unit" | "Unit" | "Spell" | "Gear" | "Battlefield" | "Rune";

interface Want {
  slug: string;
  /** Exact product name, minus any parenthetical printing suffix. */
  name: string;
  type?: CardType;
}

/** Cards the article names outright. */
const WANTED: Want[] = [
  { slug: "promising-future", name: "Promising Future" },
  // Example 1 — the Lux Infinite walkthrough.
  { slug: "progress-day", name: "Progress Day" },
  { slug: "sabotage", name: "Sabotage" },
  // Examples 2 and 3 — the Jayce Aurora walkthroughs.
  { slug: "dazzling-aurora", name: "Dazzling Aurora" },
  { slug: "salvage", name: "Salvage" },
  { slug: "ravenbloom-prefect", name: "Ravenbloom Prefect" },
  // Example 4.
  { slug: "star-crossed", name: "Star-Crossed" },
  // Strategy section.
  { slug: "ocean-drake", name: "Ocean Drake" },
  { slug: "defy", name: "Defy" },
];

/**
 * Cards the article names loosely ("Ekko Recurrent", "Brynhir") — resolved by
 * name prefix so a subtitle the article omits doesn't lose the card.
 */
const BY_PREFIX: Want[] = [
  { slug: "ekko-recurrent", name: "Ekko - Recurrent" },
  { slug: "brynhir", name: "Brynhir" },
];

/** Legends the article names only by champion (deck names, trigger owners). */
const BY_CHAMPION: { slug: string; champion: string; type: CardType }[] = [
  { slug: "jayce", champion: "Jayce", type: "Legend" },
  { slug: "lux", champion: "Lux", type: "Legend" },
  { slug: "jhin", champion: "Jhin", type: "Legend" },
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

/** Product name minus its printing suffix: "Star-Crossed (Metal)" → base. */
function baseName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*/g, " ").trim();
}

/** Hyphens fold to spaces so "Star-Crossed" matches however the catalog spells it. */
const norm = (s: string) => s.toLowerCase().replace(/['’]/g, "").replace(/[-–]/g, " ").replace(/\s+/g, " ").trim();

/** Prefer the plain printing over Signature/Overnumbered/Alternate/Metal frames. */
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
  // Newest products sometimes lack the 1000px rendition — walk down until one
  // answers rather than failing the whole sync on a fresh Vendetta card.
  const urls = [
    p.imageUrl.replace(/_\d+w\.jpg$/, "_in_1000x1000.jpg"),
    p.imageUrl.replace(/_\d+w\.jpg$/, "_in_437x437.jpg"),
    p.imageUrl,
  ];
  for (const url of urls) {
    const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(30000) });
    if (!res.ok) continue;
    const bytes = Buffer.from(await res.arrayBuffer());
    const file = `${slug}.jpg`;
    writeFileSync(path.join(ART_DIR, file), bytes);
    return file;
  }
  throw new Error(`${slug}: no art rendition answered (${p.imageUrl})`);
}

async function main() {
  mkdirSync(ART_DIR, { recursive: true });
  mkdirSync(path.dirname(GENERATED), { recursive: true });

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

  for (const want of BY_PREFIX) {
    const hit = pick(
      products.filter(
        (p) => norm(baseName(p.name)).startsWith(norm(want.name)) && (!want.type || ext(p, "Card Type") === want.type)
      )
    );
    if (hit) resolved.push({ slug: want.slug, product: hit });
    else missing.push(`${want.slug} (${want.name}*, prefix)`);
  }

  for (const want of BY_CHAMPION) {
    const hit = pick(
      products.filter(
        (p) => ext(p, "Card Type") === want.type && norm(baseName(p.name)).startsWith(`${norm(want.champion)} `)
      )
    );
    if (hit) resolved.push({ slug: want.slug, product: hit });
    else missing.push(`${want.slug} (${want.champion} ${want.type})`);
  }

  console.log(`downloading ${resolved.length} card images…`);
  const entries: string[] = [];
  for (const { slug, product } of resolved) {
    let file: string;
    try {
      file = await downloadArt(product, slug);
    } catch (e) {
      missing.push(`${slug} (art download failed: ${(e as Error).message})`);
      continue;
    }
    const name = baseName(product.name);
    console.log(`  ${slug.padEnd(20)} ${name}  [${product.setCode} ${ext(product, "Number")}]  ${ext(product, "Card Type")}`);
    entries.push(
      `  "${slug}": { name: ${JSON.stringify(name)}, type: ${JSON.stringify(ext(product, "Card Type"))}, ` +
        `set: ${JSON.stringify(product.setCode ?? "")}, number: ${JSON.stringify(ext(product, "Number"))}, ` +
        `file: ${JSON.stringify(file)} },`
    );
  }

  writeFileSync(
    GENERATED,
    `// GENERATED by scripts/pfuture/sync-cards.ts — do not edit by hand.\n` +
      `// Real Riftbound card art vendored to public/pf-cards/ from tcgcsv.com\n` +
      `// (TCGplayer catalog mirror, category ${CATEGORY}).\n\n` +
      `export interface PfCard {\n  name: string;\n  type: string;\n  set: string;\n  number: string;\n  /** Filename under public/pf-cards/ */\n  file: string;\n}\n\n` +
      `export const PF_CARDS: Record<string, PfCard> = {\n${entries.join("\n")}\n};\n\n` +
      `export type PfCardSlug = keyof typeof PF_CARDS;\n`,
    "utf8"
  );

  console.log(`\nwrote ${path.relative(process.cwd(), GENERATED)}`);
  if (missing.length) {
    console.log(`\n${missing.length} unresolved — graphics fall back to a text plate for these:`);
    for (const m of missing) console.log(`  - ${m}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
