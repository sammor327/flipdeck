// Monthly compilation runner — renders SIX 1920×1080 pages to social-out/:
// three "biggest gainers" pages and three "biggest drops" pages, 15 cards
// (5×3) each. Stills only, no video.
//
//   npm run social:compile              4-week window (default)
//   npm run social:compile -- --weeks 6
//   npm run social:compile -- --game riftbound

import { loadEnvFile } from "../env";
loadEnvFile(".env.local");
loadEnvFile();

import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { prisma } from "../db";
import { GAMES, type GameSlug } from "../constants";
import { hydrateArt, productIdFromUrl, type ArtTarget } from "./art";
import { tesFontFiles, tesLogoDataUri, tesPlate } from "./brand";
import { buildCompilationSvg, CARDS_PER_PAGE, renderCompilationPng } from "./compilation";
import { fetchDirectional } from "./fetchMovers";
import type { DailyMover } from "./movers";

const OUT_DIR = join(process.cwd(), "social-out");
const PAGES = 3; // per direction

// Gainers are plentiful; drops are scarce in a bull month, so cast a wider net
// (lower price floor) to fill three full drop pages.
const GAINER_FLOOR = Number(process.env.SOCIAL_MIN_PRICE) || 3;
const DROP_FLOOR = 1;

function argValue(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

async function main() {
  const requested = argValue("--game") ?? process.env.SOCIAL_GAME ?? "riftbound";
  const game = GAMES.find((g) => g.slug === requested);
  if (!game) throw new Error(`unknown game "${requested}"`);
  const gameSlug = game.slug as GameSlug;
  const weeks = Math.max(1, Number(argValue("--weeks")) || 4);
  const now = new Date();

  const [gainers, drops] = await Promise.all([
    fetchDirectional(gameSlug, "up", weeks * 7, GAINER_FLOOR),
    fetchDirectional(gameSlug, "down", weeks * 7, DROP_FLOOR),
  ]);
  console.log(`[compile] ${gainers.movers.length} gainers (>=$${GAINER_FLOOR}) · ${drops.movers.length} drops (>=$${DROP_FLOOR}) over ${weeks} weeks`);

  const gainerPages = chunk(gainers.movers, CARDS_PER_PAGE).slice(0, PAGES);
  const dropPages = chunk(drops.movers, CARDS_PER_PAGE).slice(0, PAGES);

  // Resolve art once across every card shown (shares the champion-art cache and
  // populates public/brand/cardart), so a real image always shows where one
  // exists — own scan, else a same-champion base-set card's art.
  const shown = [...gainerPages.flat(), ...dropPages.flat()];
  const targets: (ArtTarget & { mover: DailyMover })[] = shown.map((m) => ({
    cacheKey: productIdFromUrl(m.imageUrl) ?? m.cardId,
    name: m.name,
    imageUrl: m.imageUrl,
    mover: m,
  }));
  const missing = await hydrateArt(targets, gainers.pool);
  for (const t of targets) t.mover.artDataUri = t.artDataUri;
  console.log(`[compile] art: ${shown.length - missing.length}/${shown.length} cards with real art` + (missing.length ? ` · ${missing.length} using named placeholder` : ""));
  if (missing.length) console.log("[compile] no art found for: " + missing.join(", ") + `\n[compile]   → drop <productId>.png into public/brand/cardart/ to force these.`);

  const logo = tesLogoDataUri();
  const plate = tesPlate("plain")?.dataUri ?? null;
  const fonts = tesFontFiles();
  mkdirSync(OUT_DIR, { recursive: true });
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const render = (pages: DailyMover[][], direction: "up" | "down") => {
    pages.forEach((pageMovers, i) => {
      if (pageMovers.length === 0) return;
      const start = i * CARDS_PER_PAGE;
      const rangeLabel = `${start + 1}–${start + pageMovers.length}`;
      const svg = buildCompilationSvg(pageMovers, {
        gameSlug,
        now,
        windowDays: weeks * 7,
        direction,
        rangeLabel,
        logoDataUri: logo,
        plateDataUri: plate,
      });
      const png = renderCompilationPng(svg, fonts);
      const kind = direction === "up" ? "gainers" : "drops";
      const outPath = join(OUT_DIR, `${gameSlug}-${kind}-${weeks}wk-p${i + 1}-${stamp}.png`);
      writeFileSync(outPath, png);
      console.log(`[compile] ${kind} p${i + 1} (${rangeLabel}, ${pageMovers.length} cards) → ${outPath} (${(png.length / 1024).toFixed(0)} KB)`);
    });
  };

  render(gainerPages, "up");
  render(dropPages, "down");
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error("[compile] fatal:", e instanceof Error ? e.message : e);
  await prisma.$disconnect();
  process.exit(1);
});
