// Card-art vendoring into public/deck-cards, shared by the decklist tool's
// resolve route and the bulk CSV renderer. Server-side only (fs) — never
// import from a component or the browser bundle (see shape.ts).
//
// Same rule as decks:build: a render must not depend on a live CDN, so art is
// fetched once to disk under the exact filename artFileName() gives the
// components, and every later use is offline.
import { existsSync, mkdirSync, writeFileSync } from "fs";
import path from "path";
import { artFileName, type CatalogCard } from "./catalog";

const ART_DIR = path.join(process.cwd(), "public", "deck-cards");

/** Vendor one card's art; null (not a throw) when there is none to fetch. */
export async function ensureArt(card: CatalogCard): Promise<string | null> {
  const file = artFileName(card);
  if (!file || !card.artUrl) return null;
  const dest = path.join(ART_DIR, file);
  if (existsSync(dest)) return file;
  try {
    const res = await fetch(card.artUrl, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1024) throw new Error(`${buf.length} bytes`);
    mkdirSync(ART_DIR, { recursive: true });
    writeFileSync(dest, buf);
    return file;
  } catch (err) {
    console.warn(`[decklist] art for "${card.name}" failed to vendor:`, err);
    return null; // the plate's CardImg falls back to a named panel
  }
}

/** Vendor several cards' art a few at a time, keyed by canonical card name. */
export async function ensureArtAll(cards: CatalogCard[]): Promise<Map<string, string | null>> {
  const out = new Map<string, string | null>();
  const queue = [...new Map(cards.map((c) => [c.name, c] as const)).values()];
  const workers = Array.from({ length: 6 }, async () => {
    for (let card = queue.shift(); card; card = queue.shift()) {
      out.set(card.name, await ensureArt(card));
    }
  });
  await Promise.all(workers);
  return out;
}
