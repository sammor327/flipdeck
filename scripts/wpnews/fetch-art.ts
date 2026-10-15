// Vendor the article imagery for the Winning Point news graphics set.
//
//   npx tsx scripts/wpnews/fetch-art.ts          # skips what is already there
//   npx tsx scripts/wpnews/fetch-art.ts --force  # re-download everything
//
// Riot serves these off a Sanity CDN that resizes on request, so we pull each
// one at a width the 1920x1080 plates can actually use instead of the 3840px
// originals. Files land in public/riftbound-news/ and are referenced by slug
// from src/remotion/wpnews/art.ts.
//
// The slug is the contract: art.ts refers to images by slug, never by the
// opaque Sanity hash, so a re-crop or a replaced asset is a one-line change
// here and nothing else moves.
import { existsSync, mkdirSync, writeFileSync } from "fs";
import path from "path";
import { ART_SOURCES, type ArtSource } from "../../src/remotion/wpnews/art-sources";

const OUT_DIR = path.join(process.cwd(), "public", "riftbound-news");

/** Width to request from the CDN. Plates never show art wider than ~1500px. */
const REQUEST_WIDTH = 1500;

/** Sanity encodes the original pixel dimensions in the filename: `…-1478x832.jpg`. */
function originalSize(src: string): { w: number; h: number } {
  const m = /-(\d+)x(\d+)\.[a-z]+$/i.exec(new URL(src).pathname);
  if (!m) throw new Error(`cannot read original dimensions from ${src}`);
  return { w: Number(m[1]), h: Number(m[2]) };
}

function cdnUrl(entry: ArtSource): string {
  const u = new URL(entry.src);
  if (entry.trim) {
    // `rect` is applied before `w`, and takes pixel coordinates on the
    // original, so the percentages convert against the filename dimensions.
    const { w, h } = originalSize(entry.src);
    const [l, t, r, b] = entry.trim;
    const x = Math.round((l / 100) * w);
    const y = Math.round((t / 100) * h);
    const cw = Math.round(((100 - l - r) / 100) * w);
    const ch = Math.round(((100 - t - b) / 100) * h);
    if (cw <= 0 || ch <= 0) throw new Error(`trim for ${entry.slug} removes the whole image`);
    u.searchParams.set("rect", `${x},${y},${cw},${ch}`);
  }
  u.searchParams.set("w", String(REQUEST_WIDTH));
  u.searchParams.set("q", "82");
  u.searchParams.set("auto", "format");
  return u.toString();
}

async function main() {
  const force = process.argv.includes("--force");
  mkdirSync(OUT_DIR, { recursive: true });

  let fetched = 0;
  let skipped = 0;
  let bytes = 0;

  for (const entry of ART_SOURCES) {
    const ext = entry.src.includes(".png") ? "png" : "jpg";
    const file = path.join(OUT_DIR, `${entry.slug}.${ext}`);
    if (existsSync(file) && !force) {
      skipped += 1;
      continue;
    }
    const res = await fetch(cdnUrl(entry));
    if (!res.ok) {
      console.warn(`  MISS  ${entry.slug}  (${res.status} ${res.statusText})`);
      continue;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    writeFileSync(file, buf);
    bytes += buf.length;
    fetched += 1;
    console.log(`  ok    ${entry.slug}.${ext}  ${(buf.length / 1024).toFixed(0)}KB  ${entry.note}`);
  }

  console.log(
    `\n${fetched} fetched, ${skipped} already present, ${(bytes / 1048576).toFixed(1)}MB → ${path.relative(process.cwd(), OUT_DIR)}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
