// Daily social post runner.
//
//   npm run social:daily            one shot: render + post the PNG, then exit
//   npm run social:preview          render + print tweet text, post nothing
//   npm run social:video            render the animated MP4 (Remotion), post nothing
//   npm run social:daily -- --video one shot: render + post the animated MP4
//   npm run social:daily -- --loop  long-running: post every day at SOCIAL_POST_TIME
//
// Flags: --dry-run  render and print the tweet text without posting
//        --video    post the 20s Remotion video instead of the static PNG
//        --force    post even if state.json says today's post already went out
//        --loop     stay alive and post daily at SOCIAL_POST_TIME (local)
//        --game X   game slug (default SOCIAL_GAME, then "riftbound")
//
// Credentials (real secrets → .env.local, which is git-ignored; see README):
//   TWITTER_API_KEY / TWITTER_API_SECRET — the app's consumer keys
//   TWITTER_ACCESS_TOKEN / TWITTER_ACCESS_TOKEN_SECRET — the posting account
//
// One-shot mode is designed for external schedulers (Windows Task Scheduler /
// cron); --loop exists so the same self-scheduling pattern as the worker
// (src/lib/worker/run.ts) works where no scheduler is available.

import { loadEnvFile } from "../env";
loadEnvFile(".env.local"); // real secrets first (first writer wins) …
loadEnvFile(); // … then committed dev defaults

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { prisma } from "../db";
import { GAMES, type GameSlug } from "../constants";
import { fromJson, toJson } from "../json";
import { fetchArtDataUri } from "./art";
import { tesFontFiles, tesLogoDataUri, tesPlate } from "./brand";
import { buildTweetText } from "./movers";
import { buildMoversSvg, renderPng } from "./render";
import { fetchDailyMovers } from "./fetchMovers";
import { localDateStamp, msUntil } from "./schedule";
import { credsFromEnv, postImageTweet, postVideoTweet } from "./twitter";

const OUT_DIR = join(process.cwd(), "social-out");
const STATE_FILE = join(OUT_DIR, "state.json");

interface SocialState {
  // gameSlug → { date: "yyyy-mm-dd", tweetId }
  lastPosted?: Record<string, { date: string; tweetId: string }>;
}

function readState(): SocialState {
  if (!existsSync(STATE_FILE)) return {};
  return fromJson<SocialState>(readFileSync(STATE_FILE, "utf8"), {});
}

function writeState(state: SocialState): void {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(STATE_FILE, toJson(state));
}

function argValue(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function resolveGame(): GameSlug {
  const requested = argValue("--game") ?? process.env.SOCIAL_GAME ?? "riftbound";
  const game = GAMES.find((g) => g.slug === requested);
  if (!game) {
    throw new Error(`unknown game "${requested}" — expected one of: ${GAMES.map((g) => g.slug).join(", ")}`);
  }
  return game.slug;
}

async function runOnce(opts: { dryRun: boolean; force: boolean; video: boolean; now?: Date }): Promise<void> {
  const now = opts.now ?? new Date();
  const gameSlug = resolveGame();
  const gameName = GAMES.find((g) => g.slug === gameSlug)!.name;
  const today = localDateStamp(now);

  const state = readState();
  const last = state.lastPosted?.[gameSlug];
  if (!opts.dryRun && !opts.force && last?.date === today) {
    console.log(`[social] already posted for ${gameSlug} today (tweet ${last.tweetId}) — use --force to repost.`);
    return;
  }

  // Gainers/losers, weighted by recent-event play (Rift Registry). The board
  // features 6 gainers + 6 drops; the tweet lists the top 2 of each.
  const { gainers, losers, metaEvents } = await fetchDailyMovers(gameSlug, 6);
  if (gainers.length + losers.length === 0) {
    console.log(`[social] no ${gameSlug} cards with a weekly move — nothing to post. (Has the worker run recently?)`);
    return;
  }
  const board = { gainers: gainers.slice(0, 6), losers: losers.slice(0, 6) };
  const featured = [...board.gainers, ...board.losers];

  // Inline real card art where a card has one (resvg can't fetch). Not every
  // TCGplayer product exists at every CDN size, so fall through the size
  // variants; total failure just means that panel uses the generated face.
  for (const m of featured) {
    if (!m.imageUrl) continue;
    const variants = [...new Set([m.imageUrl, m.imageUrl.replace("_400w", "_200w"), m.imageUrl.replace("_400w", "_in_1000x1000")])];
    for (const url of variants) {
      m.artDataUri = await fetchArtDataUri(url);
      if (m.artDataUri) break;
    }
    if (!m.artDataUri) console.log(`[social] art fetch failed for ${m.name} — using generated face`);
  }

  const text = buildTweetText(
    [
      { label: "Gainers", movers: gainers.slice(0, 2) },
      { label: "Drops", movers: losers.slice(0, 2) },
    ],
    { gameName, now, hashtags: process.env.SOCIAL_HASHTAGS }
  );
  mkdirSync(OUT_DIR, { recursive: true });

  let media: { kind: "image"; png: Buffer } | { kind: "video"; path: string };
  if (opts.video) {
    // Remotion render — dynamic import inside video.ts keeps image runs light.
    const { renderMoversVideo } = await import("./video");
    const mp4Path = join(OUT_DIR, `${gameSlug}-movers-${today}.mp4`);
    const lite = (m: (typeof gainers)[number]) => ({ name: m.name, price: m.price, movePct: m.movePct });
    const recap = { gainers: gainers.map(lite), losers: losers.map(lite) };
    const { bytes } = await renderMoversVideo(board, { gameSlug, now, outPath: mp4Path, recap, metaEvents });
    console.log(`[social] video → ${mp4Path} (${(bytes / 1048576).toFixed(1)} MB, 1080×1920, 20s)`);
    media = { kind: "video", path: mp4Path };
  } else {
    const png = renderPng(
      buildMoversSvg(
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
      ),
      tesFontFiles()
    );
    const pngPath = join(OUT_DIR, `${gameSlug}-movers-${today}.png`);
    writeFileSync(pngPath, png);
    console.log(`[social] graphic → ${pngPath} (${(png.length / 1024).toFixed(0)} KB, 1080×1920)`);
    media = { kind: "image", png };
  }
  console.log(`[social] tweet text (${text.length}/280):\n${text.replace(/^/gm, "  | ")}`);

  if (opts.dryRun) {
    console.log("[social] dry run — not posting.");
    return;
  }

  const creds = credsFromEnv();
  if (!creds) {
    throw new Error(
      "missing Twitter credentials — set TWITTER_API_KEY, TWITTER_API_SECRET, " +
        "TWITTER_ACCESS_TOKEN, TWITTER_ACCESS_TOKEN_SECRET in .env.local (see README → Daily social post)."
    );
  }

  const { tweetId, url } =
    media.kind === "video"
      ? await postVideoTweet(text, readFileSync(media.path), creds)
      : await postImageTweet(text, media.png, creds);
  state.lastPosted = { ...state.lastPosted, [gameSlug]: { date: today, tweetId } };
  writeState(state);
  console.log(`[social] posted → ${url}`);
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const force = process.argv.includes("--force");
  const loop = process.argv.includes("--loop");
  const video = process.argv.includes("--video");

  if (!loop) {
    await runOnce({ dryRun, force, video });
    await prisma.$disconnect();
    return;
  }

  const postTime = process.env.SOCIAL_POST_TIME || "09:00";
  console.log(`[social] loop mode — posting daily at ${postTime} local. Ctrl+C to stop.`);
  // Self-scheduling chain, like the worker: the next timer is armed only after
  // the current post settles, and a failed post retries at tomorrow's slot
  // rather than crashing the loop.
  const arm = () => {
    const wait = msUntil(postTime, new Date());
    console.log(`[social] next post in ${(wait / 3600000).toFixed(1)}h`);
    setTimeout(() => {
      runOnce({ dryRun, force, video })
        .catch((e) => console.error("[social] post failed:", e))
        .finally(arm);
    }, wait);
  };
  arm();
}

main().catch(async (e) => {
  console.error("[social] fatal:", e instanceof Error ? e.message : e);
  await prisma.$disconnect();
  process.exit(1);
});
