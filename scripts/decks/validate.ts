// Check every card name in src/lib/decks/decklists.ts against the Rift Registry
// catalog, and suggest the closest matches for anything that misses.
//
//   npx tsx scripts/decks/validate.ts
//
// The decklists are transcribed off deck-plate images, so a misread name is the
// most likely defect in the whole pipeline. This turns it into a report before
// it can become a wrong card on a slide.
import { catalogKey, loadCatalog, type CatalogCard } from "../../src/lib/decks/catalog";
import { DECKLISTS, type AuthoredDeck } from "../../src/lib/decks/decklists";
import { FIRST40_DECKS } from "../../src/lib/decks/first40-decks";

/** Levenshtein distance, for "did you mean" suggestions. */
function distance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

function suggest(name: string, cards: CatalogCard[]): string[] {
  const target = catalogKey(name);
  return cards
    .map((c) => ({ name: c.name, d: distance(target, catalogKey(c.name)) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3)
    .map((x) => `${x.name} (${x.d})`);
}

function namesOf(deck: AuthoredDeck): { where: string; name: string }[] {
  return [
    { where: "legend", name: deck.legend },
    { where: "champion", name: deck.champion },
    ...deck.battlefields.map((b) => ({ where: "battlefield", name: b })),
    ...deck.main.map(([name]) => ({ where: "main", name })),
    ...deck.sideboard.map(([name]) => ({ where: "sideboard", name })),
  ];
}

async function main() {
  const catalog = await loadCatalog();
  const all = [...catalog.values()];
  console.log(`catalog: ${all.length} cards`);

  let bad = 0;
  for (const deck of [...DECKLISTS, ...FIRST40_DECKS]) {
    const misses = namesOf(deck).filter((n) => !catalog.has(catalogKey(n.name)));
    const mainCount = deck.main.reduce((t, [, q]) => t + q, 0);
    const sideCount = deck.sideboard.reduce((t, [, q]) => t + q, 0);
    const runeCount = deck.runes.reduce((t, [, q]) => t + q, 0);
    console.log(
      `\n${deck.slug.padEnd(8)} main ${mainCount} · side ${sideCount} · runes ${runeCount} · ` +
        `battlefields ${deck.battlefields.length}${misses.length ? `  ✗ ${misses.length} unresolved` : "  ✓"}`
    );
    for (const miss of misses) {
      bad += 1;
      console.log(`  ✗ [${miss.where}] "${miss.name}"`);
      console.log(`      closest: ${suggest(miss.name, all).join(", ")}`);
    }
  }
  console.log(bad === 0 ? "\nall names resolve" : `\n${bad} unresolved name(s)`);
  process.exitCode = bad === 0 ? 0 : 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
