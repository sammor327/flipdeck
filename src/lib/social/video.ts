// Programmatic Remotion render for the daily-movers MP4: bundle the
// composition, feed it the day's movers as input props, render H.264.
// Remotion is imported dynamically so the (much more common) image-only runs
// of run.ts never pay for loading webpack + the renderer.
//
// Twitter/X constraints this output satisfies: H.264 + yuv420p, 9:16 aspect,
// 20s (limit 140s), and — enforced below — under the 15MB budget the user set
// (X's real video cap is far higher, but small files post faster and the same
// file stays usable as a GIF-style loop).

import { rmSync, statSync } from "fs";
import { join } from "path";
import type { DailyMover } from "./movers";
import { longDate } from "./movers";

export const VIDEO_MAX_BYTES = 15 * 1024 * 1024;

export interface RecapEntry {
  name: string;
  price: number;
  movePct: number;
}

export interface RecapSections {
  gainers: RecapEntry[];
  losers: RecapEntry[];
}

export interface MoverBoard {
  gainers: DailyMover[];
  losers: DailyMover[];
}

export async function renderMoversVideo(
  board: MoverBoard,
  opts: { gameSlug: string; now: Date; outPath: string; recap?: RecapSections; metaEvents?: string[] }
): Promise<{ bytes: number }> {
  const { bundle } = await import("@remotion/bundler");
  const { renderMedia, selectComposition } = await import("@remotion/renderer");

  // Hero scenes emphasize gainers (3) over drops (1), matching the board's
  // up-weighting; the recap outro carries the full 4↑/2↓ board.
  const scenes = [
    ...board.gainers.slice(0, 3).map((m, i) => ({ m, dir: "GAINER" as const, rank: i + 1 })),
    ...board.losers.slice(0, 1).map((m, i) => ({ m, dir: "DROP" as const, rank: i + 1 })),
  ];

  const lite = (m: DailyMover) => ({ name: m.name, price: m.price, movePct: m.movePct });
  const inputProps = {
    gameSlug: opts.gameSlug,
    dateLabel: longDate(opts.now),
    metaEvents: opts.metaEvents ?? [],
    recap: opts.recap ?? { gainers: board.gainers.map(lite), losers: board.losers.map(lite) },
    movers: scenes.map(({ m, dir, rank }) => ({
      name: m.name,
      setName: m.setName,
      setCode: m.setCode,
      collectorNumber: m.collectorNumber,
      rarity: m.rarity,
      finish: m.finish,
      directionLabel: dir,
      categoryLabel: m.category === "collectable" ? "COLLECTABLE" : "PLAYABLE",
      rank,
      price: m.price,
      movePct: m.movePct,
      series: m.series,
      artDataUri: m.artDataUri ?? null,
    })),
  };

  const serveUrl = await bundle({ entryPoint: join(process.cwd(), "src", "remotion", "index.ts") });
  // bundle() copies ALL of public/ (12 GB by Oct 2026) into %TEMP% and never
  // removes it; a batch of renders filled C: to 0 bytes on 2026-10-15. This
  // also runs inside the long-lived jobs worker, so it goes when the render
  // does rather than on exit.
  try {
    const composition = await selectComposition({ serveUrl, id: "DailyMovers", inputProps });

    // crf 21 lands flat-graphic content around 2–5MB; retry once at 27 in the
    // unlikely event real card art pushes past the budget.
    for (const crf of [21, 27]) {
      await renderMedia({
        composition,
        serveUrl,
        codec: "h264",
        crf,
        pixelFormat: "yuv420p",
        outputLocation: opts.outPath,
        inputProps,
      });
      const bytes = statSync(opts.outPath).size;
      if (bytes <= VIDEO_MAX_BYTES) return { bytes };
      console.log(`[social] video is ${(bytes / 1048576).toFixed(1)}MB at crf ${crf} — recompressing`);
    }
    const bytes = statSync(opts.outPath).size;
    throw new Error(`rendered video is ${(bytes / 1048576).toFixed(1)}MB, over the 15MB budget even at high compression`);
  } finally {
    rmSync(serveUrl, { recursive: true, force: true });
  }
}
