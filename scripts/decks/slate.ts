// "What should we make content about?" — rank every archetype in the recent
// Riftbound RQ meta by how much a carousel / 60s explainer about it is worth.
//
//   npm run decks:slate                 # last 4 events, top 12, with prices
//   npm run decks:slate -- --events=6   # widen the window
//   npm run decks:slate -- --top=20
//   npm run decks:slate -- --no-prices  # skip the tcgcsv fetch (offline/fast)
//
// Writes out/decks/slate.json (machine-readable, feeds the renderers) and
// out/decks/slate.md (the read-it-yourself brief).
import { mkdirSync, writeFileSync } from "fs";
import path from "path";
import { buildArchetypes, ordinal, scoreSlate, type SlateEntry } from "../../src/lib/decks/archetypes";
import { priceDeck, loadPrices, type DeckPrice } from "../../src/lib/decks/pricing";
import { loadRecentEvents, type EventData } from "../../src/lib/decks/registry";

const OUT_DIR = path.join(process.cwd(), "out", "decks");

function arg(name: string, fallback: number): number {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? Number(hit.split("=")[1]) : fallback;
}

function pct(x: number | null, digits = 1): string {
  return x == null ? "—" : `${(x * 100).toFixed(digits)}%`;
}

function eventLine(events: EventData[]): string {
  return events.map((e) => `${e.meta.id} (${e.meta.start_date}, ${e.decks.length} lists)`).join(" · ");
}

function markdown(events: EventData[], slate: SlateEntry[], prices: Map<string, DeckPrice>): string {
  const lines: string[] = [];
  lines.push("# Riftbound content slate");
  lines.push("");
  lines.push(`Window: ${events.length} events — ${eventLine(events)}`);
  lines.push(`Total decklists analysed: ${events.reduce((t, e) => t + e.decks.length, 0)}`);
  lines.push("");
  lines.push("| # | Deck | Angle | Field | Win% | Conv | Trend | Best | Build $ |");
  lines.push("|---|------|-------|-------|------|------|-------|------|---------|");
  slate.forEach((a, i) => {
    const price = prices.get(a.legend);
    lines.push(
      `| ${i + 1} | ${a.short} | ${a.angle} | ${pct(a.share)} | ${pct(a.winRate)} | ` +
        `${a.conversionIndex == null ? "—" : a.conversionIndex.toFixed(2) + "×"} | ` +
        `${a.trend >= 0 ? "+" : ""}${(a.trend * 100).toFixed(1)}% | ` +
        `${a.bestRank ? ordinal(a.bestRank) : "—"} | ${price ? "$" + price.total.toFixed(0) : "—"} |`
    );
  });
  lines.push("");

  for (const [i, a] of slate.entries()) {
    lines.push(`## ${i + 1}. ${a.short} — ${a.angle.toUpperCase()}`);
    lines.push("");
    lines.push(`**Hook:** ${a.hook}`);
    lines.push("");
    lines.push(
      `- Legend: ${a.legend}${a.champion ? ` · Champion: ${a.champion}` : ""}` +
        `${a.domains.length ? ` · ${a.domains.join(" / ")}` : ""}`
    );
    lines.push(`- ${a.pilots} pilots (${pct(a.share)} of field) · ${pct(a.winRate)} match win over ${a.matches} matches`);
    lines.push(
      `- Top-64 conversion index: ${a.conversionIndex == null ? "n/a" : a.conversionIndex.toFixed(2) + "×"} ` +
        `(${a.converted} converted)`
    );
    if (a.bestList) {
      lines.push(
        `- Best list: ${ordinal(a.bestList.result.rank as number)} — ${a.bestList.result.player_name ?? "unknown"} ` +
          `(${a.bestList.event}${a.bestList.result.record ? `, ${a.bestList.result.record}` : ""})`
      );
    }
    const price = prices.get(a.legend);
    if (price) {
      lines.push(`- Build cost: $${price.total.toFixed(0)} (main $${price.main.toFixed(0)} + side $${price.sideboard.toFixed(0)})`);
      lines.push(`- Most expensive: ${price.topCards.map((c) => `${c.qty}× ${c.card} ($${c.line.toFixed(0)})`).join(", ")}`);
      if (price.unpriced.length) lines.push(`- Unpriced cards: ${price.unpriced.join(", ")}`);
    }
    lines.push(`- Core (${a.core.length}): ${a.core.slice(0, 12).map((c) => `${c.avgQty.toFixed(1)}× ${c.card}`).join(", ")}`);
    lines.push(
      `- Flex slots (${a.flex.length}): ${a.flex.slice(0, 8).map((c) => `${c.card} ${pct(c.play, 0)}`).join(", ") || "none"}`
    );
    lines.push(`- Battlefields: ${a.battlefields.slice(0, 4).map((b) => `${b.card} ${pct(b.play, 0)}`).join(", ")}`);
    lines.push("");
  }
  return lines.join("\n");
}

async function main() {
  const eventCount = arg("events", 4);
  const top = arg("top", 12);
  const wantPrices = !process.argv.includes("--no-prices");

  console.log(`loading ${eventCount} most recent events with decklists…`);
  const events = await loadRecentEvents(eventCount);
  if (events.length === 0) throw new Error("no Rift Registry events with decklists found");
  console.log(`  ${eventLine(events)}`);

  const stats = buildArchetypes(events);
  const slate = scoreSlate(stats).slice(0, top);
  console.log(`${stats.length} archetypes → top ${slate.length} by content score`);

  const prices = new Map<string, DeckPrice>();
  if (wantPrices) {
    console.log("pricing the best list of each…");
    const table = await loadPrices();
    console.log(`  ${table.size} distinct card names priced from tcgcsv`);
    for (const a of slate) if (a.bestList) prices.set(a.legend, priceDeck(a.bestList.deck, table));
  }

  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(
    path.join(OUT_DIR, "slate.json"),
    JSON.stringify(
      {
        generatedFor: events.map((e) => ({ id: e.meta.id, name: e.meta.name, date: e.meta.start_date })),
        totalLists: events.reduce((t, e) => t + e.decks.length, 0),
        slate: slate.map((a) => ({ ...a, price: prices.get(a.legend) ?? null })),
      },
      null,
      2
    )
  );
  writeFileSync(path.join(OUT_DIR, "slate.md"), markdown(events, slate, prices));

  console.log("");
  console.log("rank  deck                  angle      field   win%    conv    trend   build");
  slate.forEach((a, i) => {
    const price = prices.get(a.legend);
    console.log(
      `${String(i + 1).padStart(4)}  ${a.short.padEnd(20).slice(0, 20)}  ${a.angle.padEnd(9)}  ` +
        `${pct(a.share).padStart(6)}  ${pct(a.winRate).padStart(6)}  ` +
        `${(a.conversionIndex == null ? "—" : a.conversionIndex.toFixed(2) + "×").padStart(6)}  ` +
        `${((a.trend >= 0 ? "+" : "") + (a.trend * 100).toFixed(1) + "%").padStart(6)}  ` +
        `${(price ? "$" + price.total.toFixed(0) : "—").padStart(6)}`
    );
  });
  console.log("");
  console.log(`wrote ${path.relative(process.cwd(), path.join(OUT_DIR, "slate.md"))} and slate.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
