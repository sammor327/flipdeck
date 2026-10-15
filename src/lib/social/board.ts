// Library entry points for generating the daily movers board on demand (the
// web platform's "click a button" path). Mirrors the board assembly in run.ts
// exactly — 6 gainers + 6 drops, play-weighted, art inlined as data URIs —
// but never touches posting state or Twitter. run.ts stays the owner of the
// scheduled daily post.

import type { GameSlug } from "../constants";
import { GAMES } from "../constants";
import { fetchArtDataUri } from "./art";
import { tesFontFiles, tesLogoDataUri, tesPlate } from "./brand";
import { fetchDailyMovers } from "./fetchMovers";
import { buildMoversSvg, renderPng } from "./render";
import type { MoverBoard } from "./video";

export function assertGameSlug(slug: string): GameSlug {
  const game = GAMES.find((g) => g.slug === slug);
  if (!game) throw new Error(`unknown game "${slug}"`);
  return game.slug;
}

/** Board + inlined art, ready for either the PNG or the MP4 renderer. */
export async function buildHydratedBoard(
  gameSlug: GameSlug
): Promise<{ board: MoverBoard; metaEvents: string[] }> {
  const { gainers, losers, metaEvents } = await fetchDailyMovers(gameSlug, 6);
  if (gainers.length + losers.length === 0) {
    throw new Error("no cards with a weekly move yet — has the price worker run recently?");
  }
  const board: MoverBoard = { gainers: gainers.slice(0, 6), losers: losers.slice(0, 6) };

  // Inline real card art where a card has one (resvg can't fetch). Fall through
  // the CDN size variants; total failure just means a generated face panel.
  for (const m of [...board.gainers, ...board.losers]) {
    if (!m.imageUrl) continue;
    const variants = [
      ...new Set([m.imageUrl, m.imageUrl.replace("_400w", "_200w"), m.imageUrl.replace("_400w", "_in_1000x1000")]),
    ];
    for (const url of variants) {
      m.artDataUri = await fetchArtDataUri(url);
      if (m.artDataUri) break;
    }
  }
  return { board, metaEvents };
}

/** The 1080×1920 daily board PNG — pure Node (resvg), takes seconds. */
export async function renderMoversBoardPng(gameSlug: GameSlug, now = new Date()): Promise<Buffer> {
  const { board, metaEvents } = await buildHydratedBoard(gameSlug);
  const svg = buildMoversSvg(
    [
      { label: "TOP GAINERS", direction: "up", movers: board.gainers },
      { label: "TOP DROPS", direction: "down", movers: board.losers },
    ],
    {
      gameSlug,
      now,
      logoDataUri: tesLogoDataUri(),
      metaEvents,
      bg: {
        base: tesPlate("plain"),
        arrowsRight: tesPlate("arrows-right"),
        arrowsLeft: tesPlate("arrows-left"),
      },
    }
  );
  return renderPng(svg, tesFontFiles());
}
