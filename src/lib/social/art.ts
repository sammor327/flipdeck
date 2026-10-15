// Card-art download for the social graphic. resvg rasterizes offline — it
// never fetches over the network — so a card's real art (Card.imageUrl) is
// downloaded here and inlined into the SVG as a data URI. Every failure path
// returns null and the renderer falls back to the generated card face, so a
// dead CDN can never block the daily post.

import { Resvg } from "@resvg/resvg-js";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

const SUPPORTED_TYPES = new Set(["image/png", "image/jpeg", "image/gif"]);
const MAX_BYTES = 8 * 1024 * 1024;
const TIMEOUT_MS = 8000;

// Local card-art store, doubling as a manual override + a download cache:
//   • Drop <productId>.png|jpg here to FORCE a card's art (TCGplayer never
//     scanned ~35 OP promos — this is how you guarantee they always show).
//   • Every successful CDN download is written here, so renders are fast,
//     work offline, and never regress if the CDN later 403s.
const CARDART_DIR = join(process.cwd(), "public", "brand", "cardart");
const EXTS = ["png", "jpg", "jpeg", "gif"] as const;
const EXT_BY_MIME: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif" };

/** Media types resvg can embed (webp/avif are not supported — skip those). */
export function isSupportedImageType(contentType: string | null | undefined): boolean {
  if (!contentType) return false;
  return SUPPORTED_TYPES.has(contentType.split(";")[0].trim().toLowerCase());
}

export function toDataUri(bytes: Buffer, contentType: string): string {
  return `data:${contentType.split(";")[0].trim().toLowerCase()};base64,${bytes.toString("base64")}`;
}

/**
 * Probe that resvg can actually DECODE the image (e.g. progressive JPEGs
 * silently render as an empty frame). Rasterizes a 16px thumbnail: a decode
 * failure produces a near-empty PNG, a real image carries entropy.
 */
export function artRenders(dataUri: string): boolean {
  try {
    const svg = `<svg width="16" height="16" xmlns="http://www.w3.org/2000/svg"><image href="${dataUri}" width="16" height="16"/></svg>`;
    return new Resvg(svg).render().asPng().length > 160;
  } catch {
    return false;
  }
}

export async function fetchArtDataUri(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type");
    if (!isSupportedImageType(contentType)) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_BYTES) return null;
    const dataUri = toDataUri(bytes, contentType as string);
    return artRenders(dataUri) ? dataUri : null;
  } catch {
    return null;
  }
}

/** TCGplayer productId embedded in an image URL, e.g. …/product/652961_400w.jpg. */
export function productIdFromUrl(url: string | null | undefined): string | null {
  return url?.match(/product\/(\d+)/)?.[1] ?? null;
}

/** Try the CDN size variants for one product image URL; first that renders wins. */
export async function fetchArtWithVariants(imageUrl: string): Promise<string | null> {
  const variants = [...new Set([imageUrl, imageUrl.replace("_400w", "_200w"), imageUrl.replace("_400w", "_in_1000x1000")])];
  for (const url of variants) {
    const uri = await fetchArtDataUri(url);
    if (uri) return uri;
  }
  return null;
}

/** Read a locally-stored (override or cached) card image as a data URI. */
export function localArtDataUri(key: string): string | null {
  for (const ext of EXTS) {
    const path = join(CARDART_DIR, `${key}.${ext}`);
    if (existsSync(path)) {
      const mime = ext === "png" ? "image/png" : ext === "gif" ? "image/gif" : "image/jpeg";
      return `data:${mime};base64,${readFileSync(path).toString("base64")}`;
    }
  }
  return null;
}

/** Persist a resolved data URI into the local store so it always shows next time. */
export function saveArtDataUri(key: string, dataUri: string): void {
  try {
    const m = dataUri.match(/^data:([^;]+);base64,(.+)$/);
    if (!m) return;
    const ext = EXT_BY_MIME[m[1]] ?? "png";
    mkdirSync(CARDART_DIR, { recursive: true });
    writeFileSync(join(CARDART_DIR, `${key}.${ext}`), Buffer.from(m[2], "base64"));
  } catch {
    /* cache is best-effort */
  }
}

/**
 * The card "character" key for same-champion art fallback. Champions ship in
 * two naming forms — "Champion - Epithet" (e.g. "Lux - Crownguard") and
 * "Champion, Title" (e.g. "Lux, Crownguard") — and both must collapse to the
 * same key so a promo with no scanned art can borrow a base card's art. Also
 * strips "(Alternate Art)" / "(Metal)" / "(Prize Wall)" parentheticals.
 */
export function championKey(name: string): string {
  const noParens = name.split(" (")[0];
  return noParens.split(/ - |, /)[0].trim().toLowerCase();
}

export interface ArtTarget {
  /** Stable cache key (TCGplayer productId preferred, else any unique id). */
  cacheKey: string;
  name: string;
  imageUrl: string | null;
  artDataUri?: string | null;
}

/**
 * Fill `artDataUri` on every target so a real image ALWAYS shows where one can
 * be found. Resolution order per card:
 *   1. local store (manual override or prior cache)
 *   2. the card's own TCGplayer image (size variants) — cached on success
 *   3. a same-champion base-set card's art from `pool` (recognizable art for
 *      the ~35 OP promos TCGplayer never scanned) — cached under this card too
 *   4. left null → the renderer draws a NAMED placeholder
 * Returns the names still missing art (for a "drop these into cardart/" report).
 * Each champion's sibling art is fetched at most once.
 */
export async function hydrateArt(
  targets: ArtTarget[],
  pool: { name: string; imageUrl: string | null }[] = []
): Promise<string[]> {
  const champArt = new Map<string, string | null>();
  const missing: string[] = [];

  for (const t of targets) {
    // 1. local store
    const local = localArtDataUri(t.cacheKey);
    if (local) {
      t.artDataUri = local;
      continue;
    }
    // 2. own CDN
    if (t.imageUrl) {
      const own = await fetchArtWithVariants(t.imageUrl);
      if (own) {
        t.artDataUri = own;
        saveArtDataUri(t.cacheKey, own);
        continue;
      }
    }
    // 3. same-champion base art
    const key = championKey(t.name);
    if (!champArt.has(key)) {
      let resolved: string | null = null;
      for (const p of pool) {
        if (!p.imageUrl || championKey(p.name) !== key) continue;
        resolved = localArtDataUri(productIdFromUrl(p.imageUrl) ?? "") ?? (await fetchArtWithVariants(p.imageUrl));
        if (resolved) break;
      }
      champArt.set(key, resolved);
    }
    const sibling = champArt.get(key) ?? null;
    if (sibling) {
      t.artDataUri = sibling;
      saveArtDataUri(t.cacheKey, sibling);
      continue;
    }
    // 4. no art anywhere
    t.artDataUri = null;
    missing.push(t.name);
  }
  return missing;
}
