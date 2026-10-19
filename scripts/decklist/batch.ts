// Bulk-render decklist plates from the co-stream control panel's transposed
// "Deck List Database" CSV (decks as columns, list lines as rows — the shape
// src/lib/decks/csv.ts reads).
//
//   npm run decklist:batch -- --csv="C:\...\Deck List Database.csv"
//   npm run decklist:batch -- --csv=... --list              # inventory only, no render
//   npm run decklist:batch -- --csv=... --only=Viktor,AnuDiana
//   npm run decklist:batch -- --csv=... --transparent      # alpha PNGs for compositing
//   npm run decklist:batch -- --csv=... --strict           # skip decks with unresolved names
//
// Output: out/decklist/batch/<deck-name-slug>.png (duplicate names get -2, -3…).
//
// Unlike the web tool, unresolved names do NOT block by default — a batch run
// should produce 99 good plates and one loud report line, not stop at the
// first typo in someone else's spreadsheet. The miss renders as a named dark
// panel, and the report prints the closest catalog names so the sheet can be
// fixed and re-run (already-rendered decks are cheap to redo).
import { existsSync, mkdirSync, readFileSync, rmSync } from "fs";
import path from "path";
import { loadCatalog, lookup } from "../../src/lib/decks/catalog";
import { decksFromCsv } from "../../src/lib/decks/csv";
import { checkLegality, parseDecklist } from "../../src/lib/decks/parse";
import { plateFromParsed, type ResolvedCard } from "../../src/lib/decks/plate";
import { suggest } from "../../src/lib/decks/suggest";
import { ensureArtAll } from "../../src/lib/decks/vendor";

const ENTRY = path.join(process.cwd(), "src", "remotion", "index.ts");
const OUT_DIR = path.join(process.cwd(), "out", "decklist", "batch");

function slugify(name: string): string {
  // Unicode letters stay — half the sheet's deck names are Chinese, and
  // "学姐不爱我了.png" beats "deck-17.png" as a filename.
  return (
    name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "deck"
  );
}

function deckNames(d: ReturnType<typeof parseDecklist>): string[] {
  return [
    ...(d.legend ? [d.legend] : []),
    ...(d.champion ? [d.champion] : []),
    ...d.battlefields,
    ...d.main.map((e) => e.name),
    ...d.sideboard.map((e) => e.name),
  ];
}

async function main() {
  const argv = process.argv.slice(2);
  const arg = (name: string) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const csvPath = arg("csv");
  if (!csvPath) throw new Error('usage: npm run decklist:batch -- --csv="path\\to\\sheet.csv" [--list] [--only=a,b] [--transparent] [--strict]');
  const only = arg("only")
    ? new Set(arg("only")!.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean))
    : null;
  const listOnly = argv.includes("--list");
  const transparent = argv.includes("--transparent");
  const strict = argv.includes("--strict");
  const noSideboard = argv.includes("--no-sideboard");
  // Skip outputs that already exist — for resuming an interrupted run, NOT
  // for day-to-day use: after a Plate.tsx change, existing files are stale.
  const resume = argv.includes("--resume");

  const sheet = decksFromCsv(readFileSync(csvPath, "utf8"));
  const picked = sheet.filter((d) => !only || only.has(d.name.toLowerCase()));
  if (picked.length === 0) throw new Error(`no deck in the sheet matches --only=${[...(only ?? [])].join(",")}`);

  const decks = picked.map((entry) => {
    const parsed = parseDecklist(entry.list);
    return { entry, parsed, warnings: [...parsed.warnings, ...checkLegality(parsed)] };
  });

  if (listOnly) {
    console.log(`${decks.length} deck(s) in ${path.basename(csvPath)}:`);
    for (const { entry, parsed, warnings } of decks) {
      const main = parsed.main.reduce((t, e) => t + e.qty, 0);
      console.log(
        `  ${entry.name.padEnd(24)} ${entry.event.padEnd(18)} ${String(main).padStart(2)} main · ${parsed.sideboard.length} side names` +
          `${warnings.length ? `  [${warnings.length} warning(s)]` : ""}`
      );
    }
    return;
  }

  console.log("loading card catalog (Rift Registry + tcgcsv)…");
  const catalog = await loadCatalog();
  console.log(`  ${catalog.size} cards`);

  // Resolve every unique name across the whole sheet once, then vendor all art.
  const uniqueNames = [...new Set(decks.flatMap((d) => deckNames(d.parsed)))];
  const hits = new Map<string, NonNullable<ReturnType<typeof lookup>>>();
  const misses: string[] = [];
  for (const name of uniqueNames) {
    const meta = lookup(catalog, name);
    if (meta) hits.set(name, meta);
    else misses.push(name);
  }
  console.log(`resolving ${uniqueNames.length} unique names: ${hits.size} hit, ${misses.length} miss`);
  console.log("vendoring art…");
  const art = await ensureArtAll([...hits.values()]);

  const resolvedFor = (name: string): ResolvedCard | null => {
    const meta = hits.get(name);
    if (!meta) return null;
    return {
      name: meta.name,
      cardId: meta.cardId,
      type: meta.type,
      energy: meta.energy,
      domains: meta.domains,
      art: art.get(meta.name) ?? null,
    };
  };

  const { bundle } = await import("@remotion/bundler");
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  console.log("bundling…");
  const serveUrl = await bundle({ entryPoint: ENTRY });
  // bundle() copies ALL of public/ (12 GB by Oct 2026) into %TEMP% and never
  // removes it; a batch of renders filled C: to 0 bytes on 2026-10-15
  process.on("exit", () => rmSync(serveUrl, { recursive: true, force: true }));
  mkdirSync(OUT_DIR, { recursive: true });

  const usedSlugs = new Map<string, number>();
  let rendered = 0;
  let skipped = 0;

  for (const { entry, parsed, warnings } of decks) {
    const unresolved = [...new Set(deckNames(parsed).filter((n) => !hits.has(n)))];
    const flags = [
      ...unresolved.map((n) => {
        const near = suggest(catalog, n)[0];
        return `unresolved "${n}"${near ? ` (closest: ${near})` : ""}`;
      }),
      ...warnings,
    ];

    if (strict && unresolved.length > 0) {
      skipped += 1;
      console.log(`\n✗ ${entry.name} — skipped (--strict): ${flags.join("; ")}`);
      continue;
    }

    const base = slugify(entry.name);
    const n = (usedSlugs.get(base) ?? 0) + 1;
    usedSlugs.set(base, n);
    const slug = n === 1 ? base : `${base}-${n}`;
    const output = path.join(OUT_DIR, `${slug}${transparent ? "-transparent" : ""}${noSideboard ? "-mainboard" : ""}.png`);
    if (resume && existsSync(output)) {
      skipped += 1;
      // Still worth the report: a resumed run is how you re-check the sheet.
      if (flags.length) {
        console.log(`\n• ${entry.name} — already rendered`);
        for (const f of flags) console.log(`    ⚠ ${f}`);
      }
      continue;
    }

    const inputProps = plateFromParsed(parsed, resolvedFor, {
      background: !transparent,
      showSideboard: !noSideboard,
    }) as unknown as Record<string, unknown>;
    // Per-deck selectComposition, not one shared call: renderStill draws the
    // props RESOLVED at selection time, so a shared selection would render
    // every deck with the first deck's cards (found the hard way — a shared
    // {} selection produced 102 empty plates).
    const composition = await selectComposition({ serveUrl, id: "DecklistPlate", inputProps });
    await renderStill({
      composition,
      serveUrl,
      inputProps,
      imageFormat: "png",
      frame: 0,
      output,
      timeoutInMilliseconds: 120000,
    });
    rendered += 1;
    console.log(`\n✓ ${entry.name} → ${path.relative(process.cwd(), output)}`);
    for (const f of flags) console.log(`    ⚠ ${f}`);
  }

  console.log(`\n${rendered} rendered, ${skipped} skipped → ${path.relative(process.cwd(), OUT_DIR)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
