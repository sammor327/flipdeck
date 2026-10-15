// Compilation walls on demand: the six 1920×1080 gainer/drop pages the
// monthly `social:compile` CLI produces, zipped for download. Reuses the same
// building blocks (fetchDirectional → hydrateArt → buildCompilationSvg →
// renderCompilationPng); floors and page math mirror src/lib/social/compile.ts.

import { writeFileSync } from "fs";
import path from "path";
import { hydrateArt, productIdFromUrl, type ArtTarget } from "@/lib/social/art";
import { assertGameSlug } from "@/lib/social/board";
import { tesFontFiles, tesLogoDataUri, tesPlate } from "@/lib/social/brand";
import { buildCompilationSvg, CARDS_PER_PAGE, renderCompilationPng } from "@/lib/social/compilation";
import { fetchDirectional } from "@/lib/social/fetchMovers";
import type { DailyMover } from "@/lib/social/movers";
import { CompileWallsPayloadSchema } from "../types";
import type { Pipeline } from "./index";
import { saveFileOutput, zipFiles } from "./util";

const PAGES = 3; // per direction
const WEEKS = 4;
const DROP_FLOOR = 1; // drops are scarce; cast a wider net than gainers

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export const run: Pipeline = async (job, ctx) => {
  const { gameSlug } = CompileWallsPayloadSchema.parse(job.payload);
  const slug = assertGameSlug(gameSlug);
  const now = new Date();
  const gainerFloor = Number(process.env.SOCIAL_MIN_PRICE) || 3;

  await ctx.progress("ranking 4-week gainers and drops");
  const [gainers, drops] = await Promise.all([
    fetchDirectional(slug, "up", WEEKS * 7, gainerFloor),
    fetchDirectional(slug, "down", WEEKS * 7, DROP_FLOOR),
  ]);
  const gainerPages = chunk(gainers.movers, CARDS_PER_PAGE).slice(0, PAGES);
  const dropPages = chunk(drops.movers, CARDS_PER_PAGE).slice(0, PAGES);

  await ctx.progress("resolving card art");
  const shown = [...gainerPages.flat(), ...dropPages.flat()];
  if (shown.length === 0) throw new Error("no movers in the window — has the price worker run recently?");
  const targets: (ArtTarget & { mover: DailyMover })[] = shown.map((m) => ({
    cacheKey: productIdFromUrl(m.imageUrl) ?? m.cardId,
    name: m.name,
    imageUrl: m.imageUrl,
    mover: m,
  }));
  await hydrateArt(targets, gainers.pool);
  for (const t of targets) t.mover.artDataUri = t.artDataUri;

  const logo = tesLogoDataUri();
  const plate = tesPlate("plain")?.dataUri ?? null;
  const fonts = tesFontFiles();
  const stamp = now.toISOString().slice(0, 10);
  const files: string[] = [];

  const render = (pages: DailyMover[][], direction: "up" | "down") => {
    pages.forEach((pageMovers, i) => {
      if (pageMovers.length === 0) return;
      const start = i * CARDS_PER_PAGE;
      const svg = buildCompilationSvg(pageMovers, {
        gameSlug: slug,
        now,
        windowDays: WEEKS * 7,
        direction,
        rangeLabel: `${start + 1}–${start + pageMovers.length}`,
        logoDataUri: logo,
        plateDataUri: plate,
      });
      const png = renderCompilationPng(svg, fonts);
      const kind = direction === "up" ? "gainers" : "drops";
      const outPath = path.join(ctx.scratch, `${slug}-${kind}-${WEEKS}wk-p${i + 1}-${stamp}.png`);
      writeFileSync(outPath, png);
      files.push(outPath);
    });
  };

  await ctx.progress("rendering wall pages");
  render(gainerPages, "up");
  render(dropPages, "down");

  await ctx.progress("zipping and uploading");
  const zipPath = path.join(ctx.scratch, `${slug}-walls-${WEEKS}wk-${stamp}.zip`);
  await zipFiles(files, zipPath);
  await saveFileOutput(
    job.id,
    zipPath,
    path.basename(zipPath),
    `Compilation walls (${files.length} PNGs, .zip)`,
    "application/zip"
  );
};
