// Resolve pasted card names against the merged Rift Registry + tcgcsv catalog
// for the decklist web tool. Pure lookup plus two side jobs the client can't
// do: did-you-mean suggestions for misses, and art vendoring into
// public/deck-cards for EVERY resolved card — the plate is a card grid, so
// every name shown needs its scan. Same "a render must not depend on a live
// CDN" rule as decks:build, and the vendored file doubles as the live
// preview's image. Vendoring is per-card cached on disk, so only names never
// seen before touch the network.
import { NextResponse } from "next/server";
import { z } from "zod";
import { loadCatalog, lookup, type CatalogCard } from "@/lib/decks/catalog";
import type { ResolveResponse } from "@/lib/decks/plate";
import { suggest } from "@/lib/decks/suggest";
import { ensureArtAll } from "@/lib/decks/vendor";

export const dynamic = "force-dynamic";

const BodySchema = z.object({
  names: z.array(z.string().min(1)).max(200),
});

// The catalog is a few thousand cards over ~70 HTTP fetches — memoised across
// requests AND across dev-server hot reloads, which reset module state.
const g = globalThis as typeof globalThis & { __flipdeckCatalog?: Promise<Map<string, CatalogCard>> };
function catalogOnce(): Promise<Map<string, CatalogCard>> {
  g.__flipdeckCatalog ??= loadCatalog().catch((err) => {
    // A failed load must not poison every later request with the cached rejection.
    g.__flipdeckCatalog = undefined;
    throw err;
  });
  return g.__flipdeckCatalog;
}

export async function POST(request: Request) {
  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const { names } = parsed.data;

  let catalog: Map<string, CatalogCard>;
  try {
    catalog = await catalogOnce();
  } catch (err) {
    return NextResponse.json(
      { error: `card catalog failed to load: ${(err as Error).message}` },
      { status: 502 }
    );
  }

  const cards: ResolveResponse["cards"] = {};
  const suggestions: ResolveResponse["suggestions"] = {};
  const hits = new Map<string, CatalogCard>();

  for (const name of new Set(names)) {
    const meta = lookup(catalog, name);
    if (!meta) {
      cards[name] = null;
      suggestions[name] = suggest(catalog, name);
      continue;
    }
    hits.set(name, meta);
  }

  const art = await ensureArtAll([...hits.values()]);
  for (const [name, meta] of hits) {
    cards[name] = {
      name: meta.name,
      cardId: meta.cardId,
      type: meta.type,
      energy: meta.energy,
      domains: meta.domains,
      art: art.get(meta.name) ?? null,
    };
  }

  return NextResponse.json({ cards, suggestions } satisfies ResolveResponse);
}
