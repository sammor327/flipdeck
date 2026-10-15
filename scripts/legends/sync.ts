// Vendor every Riftbound legend card and its domain identity, for the legend
// background plates.
//
//   npx tsx scripts/legends/sync.ts
//   npx tsx scripts/legends/sync.ts --no-art    # refresh the data, keep the art
//
// Same source as scripts/cube/sync-cards.ts: tcgcsv.com's mirror of the
// TCGplayer catalog (category 89), queried directly rather than through the
// database, because riftbound:sync only keeps the top 200 cards by market price
// and most legends never make that cut.
//
// Legends carry TWO domains ("Fury;Calm"), which is the whole reason this data
// is worth pulling rather than hand-listing: the backdrop plates take their
// colour scheme from the legend's real domain pair, so a plate can never drift
// out of sync with the card it belongs to.
//
// Every legend prints several times (base, Overnumbered, Signature). They share
// one illustration, so only the base printing is kept.
//
// Writes public/legend-cards/<slug>.jpg plus src/remotion/legends/legends.generated.ts.
// Art is vendored, like public/brand, so a render never depends on a live CDN.
import { existsSync, mkdirSync, writeFileSync } from "fs";
import path from "path";

const CATEGORY = 89;
const BASE = `https://tcgcsv.com/tcgplayer/${CATEGORY}`;
// tcgcsv and the TCGplayer CDN both reject the default undici user-agent.
const HEADERS = { "User-Agent": "flipdeck/1.0 (+https://github.com/sammor327/flipdeck)" };
const ART_DIR = path.join(process.cwd(), "public", "legend-cards");
const GENERATED = path.join(process.cwd(), "src", "remotion", "legends", "legends.generated.ts");

const DOMAINS = ["Fury", "Calm", "Mind", "Body", "Chaos", "Order"] as const;
type Domain = (typeof DOMAINS)[number];

interface Product {
  productId: number;
  name: string;
  imageUrl: string;
  extendedData?: { name: string; value: string }[];
}

interface Group {
  groupId: number;
  abbreviation: string;
}

interface Legend {
  slug: string;
  /** Full card name, e.g. "Akali - Rogue Assassin". */
  name: string;
  /** "Akali" */
  champion: string;
  /** "Rogue Assassin" */
  title: string;
  domains: [Domain, Domain];
  set: string;
  number: string;
  /** Null when TCGplayer serves no image for this product at any size. */
  file: string | null;
}

function ext(p: Product, key: string): string | undefined {
  return p.extendedData?.find((e) => e.name === key)?.value;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return (await res.json()) as T;
}

/**
 * Legends print as base, "(Overnumbered)" and "(Signature)". All three share one
 * illustration, so the parenthetical printings are dropped rather than
 * deduplicated after the fact: keeping them would mean three plates per legend.
 */
function isBasePrinting(name: string): boolean {
  return !/\s\([^)]+\)$/.test(name);
}

function parseDomains(raw: string | undefined, name: string): [Domain, Domain] {
  const parts = (raw ?? "").split(";").map((s) => s.trim()).filter(Boolean);
  const bad = parts.filter((p) => !DOMAINS.includes(p as Domain));
  if (bad.length) throw new Error(`${name}: unknown domain(s) ${bad.join(", ")}`);
  if (parts.length !== 2) {
    throw new Error(`${name}: expected 2 domains, got ${parts.length} (${raw ?? "none"})`);
  }
  return parts as [Domain, Domain];
}

/**
 * The CDN serves a different set of derivatives per product and 403s the rest,
 * with no way to ask which exist. So walk down from the biggest: the plates only
 * sample colour, so a smaller source degrades the input gracefully, whereas a
 * hard failure would cost the whole set for one card.
 */
const ART_SIZES = ["_in_1000x1000.jpg", "_in_831x831.jpg", "_in_600x600.jpg", "_400w.jpg", "_200w.jpg"];

/**
 * Null when the CDN serves no derivative at all. Some products 403 at every
 * size (Annie, Lux); that is a gap in TCGplayer's images, not a bug here, and it
 * must not cost the whole set. A plate without art falls back to its domain
 * colours, which is a slightly flatter plate rather than a missing one.
 */
async function vendorArt(p: Product, file: string): Promise<string | null> {
  const dest = path.join(ART_DIR, file);
  if (existsSync(dest)) return "cached";
  for (const size of ART_SIZES) {
    const url = p.imageUrl.replace(/_\d+w\.jpg$/, size);
    const res = await fetch(url, { headers: HEADERS });
    if (res.ok) {
      writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
      return size;
    }
  }
  return null;
}

async function main(): Promise<void> {
  const skipArt = process.argv.includes("--no-art");
  mkdirSync(ART_DIR, { recursive: true });
  mkdirSync(path.dirname(GENERATED), { recursive: true });

  const groups = await getJson<{ results: Group[] }>(`${BASE}/groups`);
  const legends: Legend[] = [];
  const seen = new Set<string>();
  const missingArt: string[] = [];

  for (const g of groups.results) {
    const { results } = await getJson<{ results: Product[] }>(`${BASE}/${g.groupId}/products`);
    for (const p of results) {
      if (ext(p, "Card Type") !== "Legend") continue;
      if (!isBasePrinting(p.name)) continue;

      const slug = slugify(p.name);
      if (seen.has(slug)) continue;
      seen.add(slug);

      const [champion, ...rest] = p.name.split(" - ");
      const name = `${slug}.jpg`;
      const size = skipArt
        ? existsSync(path.join(ART_DIR, name)) ? "cached" : null
        : await vendorArt(p, name);
      if (!size) missingArt.push(slug);

      legends.push({
        slug,
        name: p.name,
        champion: champion.trim(),
        title: rest.join(" - ").trim(),
        domains: parseDomains(ext(p, "Domain"), p.name),
        set: g.abbreviation,
        number: ext(p, "Number") ?? "",
        file: size ? name : null,
      });
    }
  }

  legends.sort((a, b) => a.champion.localeCompare(b.champion) || a.title.localeCompare(b.title));
  if (!legends.length) throw new Error("no legends found; the catalog shape probably changed");

  const body = legends
    .map(
      (l) =>
        `  { slug: ${JSON.stringify(l.slug)}, name: ${JSON.stringify(l.name)}, ` +
        `champion: ${JSON.stringify(l.champion)}, title: ${JSON.stringify(l.title)}, ` +
        `domains: [${l.domains.map((d) => JSON.stringify(d)).join(", ")}], ` +
        `set: ${JSON.stringify(l.set)}, number: ${JSON.stringify(l.number)}, ` +
        `file: ${l.file === null ? "null" : JSON.stringify(l.file)} },`,
    )
    .join("\n");

  writeFileSync(
    GENERATED,
    `// GENERATED by scripts/legends/sync.ts. Do not edit by hand.
// Every Riftbound legend, base printing only, with the domain pair its backdrop
// plate is coloured from. Art vendored to public/legend-cards/ from tcgcsv.com.

import type { Domain } from "../cube/props";

export interface LegendCard {
  slug: string;
  /** Full card name, e.g. "Akali - Rogue Assassin". */
  name: string;
  champion: string;
  title: string;
  /** Legends are always two domains; the first drives the plate's base hue. */
  domains: [Domain, Domain];
  set: string;
  number: string;
  /**
   * Filename under public/legend-cards/, or null when TCGplayer serves no image
   * for this product. A null here means the plate is coloured from its domains
   * alone rather than sampled from the card.
   */
  file: string | null;
}

export const LEGENDS: LegendCard[] = [
${body}
];
`,
  );

  console.log(`${legends.length} legends -> ${path.relative(process.cwd(), GENERATED)}`);
  for (const l of legends) {
    console.log(`  ${l.slug.padEnd(34)} ${l.domains.join("/").padEnd(12)} ${l.file ? "" : "(no art)"}`);
  }
  if (missingArt.length) {
    console.warn(`\n${missingArt.length} without art, plates fall back to domain colour: ${missingArt.join(", ")}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
