// Vendor the real card art the 2v2 graphics reference.
//
//   npx tsx scripts/twos/sync-cards.ts
//
// Source is tcgcsv.com's mirror of the TCGplayer catalog (category 89), the
// same feed riftbound:sync uses. It is queried directly rather than through the
// database because riftbound:sync only stores the top 200 cards by market
// price, and half the cards this script wants (Party Favors, On the Hunt, Mask
// of Foresight …) are bulk commons that never make that cut.
//
// Writes public/twos-cards/<slug>.jpg plus src/remotion/twos/cards.generated.ts.
// Art is vendored, like public/brand, so a render never depends on a live CDN.
import { mkdirSync, writeFileSync } from "fs";
import path from "path";

const CATEGORY = 89;
const BASE = `https://tcgcsv.com/tcgplayer/${CATEGORY}`;
// tcgcsv and the TCGplayer CDN both reject the default undici user-agent.
const HEADERS = { "User-Agent": "flipdeck/1.0 (+https://github.com/sammor327/flipdeck)" };
const ART_DIR = path.join(process.cwd(), "public", "twos-cards");
const GENERATED = path.join(process.cwd(), "src", "remotion", "twos", "cards.generated.ts");

/** Card Type values used to disambiguate same-champion printings. */
type CardType = "Legend" | "Champion Unit" | "Unit" | "Spell" | "Gear" | "Battlefield";

interface Want {
  slug: string;
  /** Exact product name, minus any parenthetical printing suffix. */
  name: string;
  type?: CardType;
}

/**
 * Every card the graphics name. Kept in one list so a card that stops
 * resolving is a loud failure here rather than a silent gap in a render.
 */
const WANTED: Want[] = [
  // Legends — the "support seat" menu, the pairings, and the worked example.
  { slug: "yasuo", name: "Yasuo - Unforgiven", type: "Legend" },
  { slug: "master-yi", name: "Master Yi - Wuju Master", type: "Legend" },
  { slug: "kaisa", name: "Kai'Sa - Daughter of the Void", type: "Legend" },
  { slug: "renata", name: "Renata Glasc - Chem-Baroness", type: "Legend" },
  { slug: "lillia", name: "Lillia - Bashful Bloom", type: "Legend" },
  { slug: "miss-fortune", name: "Miss Fortune - Bounty Hunter", type: "Legend" },
  { slug: "leblanc", name: "LeBlanc - Deceiver", type: "Legend" },
  { slug: "ornn", name: "Ornn - Fire Below the Mountain", type: "Legend" },
  { slug: "pyke", name: "Pyke - Bloodharbor Ripper", type: "Legend" },
  { slug: "ezreal", name: "Ezreal - Prodigal Explorer", type: "Legend" },

  // Champion units and units the script calls out by name.
  { slug: "yasuo-windrider", name: "Yasuo - Windrider", type: "Champion Unit" },
  { slug: "forge-god", name: "Ornn - Forge God", type: "Champion Unit" },
  { slug: "ruin-runner", name: "Ruin Runner" },

  // Spells and gear.
  { slug: "heart-of-dark-ice", name: "Heart of Dark Ice" },
  { slug: "time-warp", name: "Time Warp" },
  { slug: "ride-the-wind", name: "Ride The Wind" },
  { slug: "mask-of-foresight", name: "Mask of Foresight" },
  { slug: "on-the-hunt", name: "On the Hunt" },
  { slug: "promising-future", name: "Promising Future" },
  // The script's "an Aurora deck" is this card — not a champion legend, which
  // is why matching on "Aurora -" found nothing.
  { slug: "aurora", name: "Dazzling Aurora" },
  { slug: "bewitching-spirit", name: "Bewitching Spirit" },
  { slug: "pack-of-wonders", name: "Pack of Wonders" },
  { slug: "party-favors", name: "Party Favors" },
  { slug: "kings-edict", name: "King's Edict" },
  { slug: "baited-hook", name: "Baited Hook" },
];

/**
 * Champions whose legend card the script names only by champion ("an Aurora
 * deck", "hook Rek'Sai", "moved around by Irelia"). Resolved by picking that
 * champion's Legend printing, whatever it is called.
 */
const BY_CHAMPION: { slug: string; champion: string; type: CardType }[] = [
  { slug: "irelia", champion: "Irelia", type: "Legend" },
  { slug: "reksai", champion: "Rek'Sai", type: "Legend" },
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
 * Prize Wall variants are the same art or a promo frame — the clean base card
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
  // The catalog hands back a 200px thumbnail; the CDN serves the same product
  // at 1000px on the _in_1000x1000 suffix, which is what a card rendered
  // 300–600px wide actually needs.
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

  for (const want of BY_CHAMPION) {
    const hit = pick(
      products.filter(
        (p) => ext(p, "Card Type") === want.type && norm(baseName(p.name)).startsWith(`${norm(want.champion)} -`)
      )
    );
    if (hit) resolved.push({ slug: want.slug, product: hit });
    else missing.push(`${want.slug} (${want.champion} ${want.type})`);
  }

  console.log(`downloading ${resolved.length} card images…`);
  const entries: string[] = [];
  for (const { slug, product } of resolved) {
    const file = await downloadArt(product, slug);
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
    `// GENERATED by scripts/twos/sync-cards.ts — do not edit by hand.\n` +
      `// Real Riftbound card art vendored to public/twos-cards/ from tcgcsv.com\n` +
      `// (TCGplayer catalog mirror, category ${CATEGORY}).\n\n` +
      `export interface TwosCard {\n  name: string;\n  type: string;\n  set: string;\n  number: string;\n  /** Filename under public/twos-cards/ */\n  file: string;\n}\n\n` +
      `export const TWOS_CARDS: Record<string, TwosCard> = {\n${entries.join("\n")}\n};\n\n` +
      `export type TwosCardSlug = keyof typeof TWOS_CARDS;\n`,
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
