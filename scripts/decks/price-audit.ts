// One-off: print the per-card price breakdown behind the "TO BUILD" figure, so
// the number on slide 2 can be checked against something other than itself.
//
//   npx tsx scripts/decks/price-audit.ts f40-nasus
import { loadCatalog } from "../../src/lib/decks/catalog";
import { buildFirst40 } from "../../src/lib/decks/first40-build";
import { FIRST40_DECKS } from "../../src/lib/decks/first40-decks";
import { first40For } from "../../src/lib/decks/first40";

async function main() {
  const only = process.argv[2];
  const catalog = await loadCatalog();
  const upstream = await fetch("https://tcgcsv.com/last-updated.txt", {
    headers: { "User-Agent": "flipdeck/1.0 (+https://github.com/sammor327/flipdeck)" },
  }).then((r) => r.text());
  console.log(`tcgcsv last-updated: ${upstream.trim()}`);
  console.log(`fetched at:          ${new Date().toISOString()}\n`);

  for (const deck of FIRST40_DECKS) {
    if (only && deck.slug !== only) continue;
    const content = first40For(deck.slug);
    if (!content) continue;
    const piece = buildFirst40({ deck, content, catalog });

    const rows = [
      ...piece.list.flatMap((g) => g.cards),
      piece.legend,
      piece.champion,
      ...piece.battlefields,
    ];
    console.log(`${deck.slug}`);
    for (const c of rows) {
      const each = c.each == null ? "     ?" : `$${c.each.toFixed(2)}`.padStart(7);
      const line = c.each == null ? "" : `  = $${(c.each * c.qty).toFixed(2)}`;
      console.log(`  ${String(c.qty).padStart(2)}x ${c.card.padEnd(34)} ${each}${line}`);
    }
    // What the same 40 would cost at the LOW price rather than market, since
    // "to build" is arguably what a buyer actually pays.
    let low = 0;
    let lowMissing = 0;
    for (const c of rows) {
      const meta = catalog.get(
        c.card
          .toLowerCase()
          .replace(/\([^)]*\)/g, " ")
          .replace(/[^a-z0-9]+/g, " ")
          .trim(),
      );
      const l = meta?.price?.low ?? meta?.price?.market ?? null;
      if (l == null) lowMissing++;
      else low += l * c.qty;
    }
    console.log(`  low-price total $${low.toFixed(2)}${lowMissing ? ` (${lowMissing} missing)` : ""}`);
    console.log(`  main      $${piece.price.main.toFixed(2)}`);
    console.log(`  fixtures  $${piece.price.fixtures.toFixed(2)}`);
    console.log(`  TOTAL     $${piece.price.total.toFixed(2)}`);
    if (piece.price.unpriced.length) {
      console.log(`  UNPRICED (silently counted as $0): ${piece.price.unpriced.join(", ")}`);
    } else {
      console.log(`  every card priced`);
    }
    console.log();
  }
}

main();
