// Build one tournament-match short from a cut config:
//   1. ffmpeg-cut [startSec, endSec] out of the broadcast slice AND crop the
//      play area out of its overlay chrome, into a mezzanine under
//      public/shorts-src/ (Remotion serves public/)
//   2. slice the full-clip captions to the window, shift to short-relative ms,
//      merge whisper's BPE sub-word tokens, apply per-short fixes
//   3. write the composition props JSON next to the config
//   4. bundle + render H.264 1080x1920@60 into exports/
//
//   npx tsx scripts/shorts/build-match-short.ts <config.json> [--skip-render]
import { execFileSync } from "child_process";
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "fs";
import path from "path";
import ffmpegPath from "ffmpeg-static";
import type { Caption } from "@remotion/captions";
import type { MatchPlayer, MatchShortProps } from "../../src/remotion/shorts/match-props";

export interface MatchShortConfig {
  /** kebab-case output name, e.g. "gf-four-to-eight" */
  id: string;
  /** source match slice */
  video: string;
  /** full-clip captions JSON from transcribe.ts */
  captionsJson: string;
  /** cut window, absolute seconds in the source slice */
  startSec: number;
  endSec: number;

  round: string;
  hook: string;
  left: MatchPlayer;
  right: MatchPlayer;

  /** case-insensitive whole-token regex fixes applied to caption text */
  wordFixes?: { from: string; to: string }[];
  /** multi-token fixes: consecutive tokens matching `phrase` are rewritten to `with` */
  phraseFixes?: { phrase: string; with: string }[];
  /** filler tokens dropped from captions only (audio untouched) */
  dropWords?: string[];
  captionY?: number;
  /**
   * Keep the native 16:9 frame instead of cropping to the play area. Set for
   * windows that contain full-frame broadcast graphics (victory card, deck
   * reveal, caster cam) — cropping those slices their edges off.
   */
  fullFrame?: boolean;
  /**
   * ffmpeg -vf override for broadcasts whose play area differs from the
   * CN vs World chrome BOARD_CROP describes (e.g. Dual Queue 2v2: client at
   * 1004x720 left of the team rail, plus a browser bar on the GF capture).
   * End with a scale to 722-high so the clip fills the board plate.
   */
  crop?: string;
}

const PUBLIC_SRC = path.join(process.cwd(), "public", "shorts-src");
/**
 * The broadcast's play area, in 1280x720 source pixels: everything left of the
 * chat rail and above the sponsor ticker. Scaled to the composition's 1080-wide
 * board plate (945:632 and 1080:722 are the same 1.495 aspect).
 */
const BOARD_CROP = "crop=945:632:0:0,scale=1080:722";
/** Native 16:9, letterboxed inside the same plate by the composition. */
const FULL_FRAME = "scale=1080:608";

async function main() {
  const [configPath, flag] = process.argv.slice(2);
  if (!configPath) throw new Error("usage: build-match-short.ts <config.json> [--skip-render]");
  const cfg: MatchShortConfig = JSON.parse(readFileSync(configPath, "utf8"));
  const outDir = path.join(path.dirname(cfg.video), "exports");
  mkdirSync(PUBLIC_SRC, { recursive: true });
  mkdirSync(outDir, { recursive: true });

  // 1. mezzanine cut + board crop (input-side -ss + re-encode = frame accurate)
  const clipName = `${cfg.id}.mp4`;
  execFileSync(
    ffmpegPath as unknown as string,
    [
      "-y",
      "-ss", String(cfg.startSec),
      "-t", String(cfg.endSec - cfg.startSec),
      "-i", cfg.video,
      "-vf", cfg.fullFrame ? FULL_FRAME : cfg.crop ?? BOARD_CROP,
      "-c:v", "libx264",
      "-preset", "veryfast",
      "-crf", "16",
      "-pix_fmt", "yuv420p",
      "-c:a", "aac",
      "-b:a", "192k",
      path.join(PUBLIC_SRC, clipName),
    ],
    { stdio: "pipe" }
  );

  // 2. caption slice + fixes. Boundary semantics: tokens are kept when
  // startMs >= start && startMs < end, so endSec set to the first EXCLUDED
  // word's start cuts audio at the seam and drops that word from captions.
  const full = JSON.parse(readFileSync(cfg.captionsJson, "utf8")) as {
    offsetSec: number;
    captions: Caption[];
  };
  const startMs = (cfg.startSec - full.offsetSec) * 1000;
  const endMs = (cfg.endSec - full.offsetSec) * 1000;
  const fixes = (cfg.wordFixes ?? []).map((f) => ({ re: new RegExp(f.from, "gi"), to: f.to }));
  const drop = new Set((cfg.dropWords ?? []).map((w) => w.toLowerCase()));
  const norm = (t: string) => t.trim().toLowerCase().replace(/[^a-z']/g, "");
  const windowed = full.captions
    .filter((c) => c.startMs >= startMs && c.startMs < endMs)
    .map((c) => ({
      ...c,
      startMs: c.startMs - startMs,
      endMs: c.endMs - startMs,
      timestampMs: c.timestampMs === null ? null : c.timestampMs - startMs,
    }));
  // whisper emits BPE sub-word tokens (" Sw"+"ain", " Kha"+"'zix") — merge each
  // continuation (no leading space) into its word so captions highlight whole
  // words and the fixes below match
  const mergedWords: typeof windowed = [];
  for (const c of windowed) {
    const last = mergedWords[mergedWords.length - 1];
    if (last && !c.text.startsWith(" ")) {
      last.text += c.text;
      last.endMs = c.endMs;
    } else {
      mergedWords.push({ ...c });
    }
  }
  const sliced = mergedWords
    .filter((c) => !drop.has(c.text.trim().toLowerCase().replace(/[.,!?]+$/, "")))
    .map((c) => ({ ...c, text: fixes.reduce((t, f) => t.replace(f.re, f.to), c.text) }));
  for (const pf of cfg.phraseFixes ?? []) {
    const words = pf.phrase.split(/\s+/).map(norm);
    const repl = pf.with.split(/\s+/);
    for (let i = 0; i <= sliced.length - words.length; i++) {
      if (!words.every((w, k) => norm(sliced[i + k].text) === w)) continue;
      for (let k = 0; k < words.length; k++) sliced[i + k].text = k < repl.length ? ` ${repl[k]}` : "";
      if (repl.length > words.length)
        sliced[i + words.length - 1].text += ` ${repl.slice(words.length).join(" ")}`;
    }
  }
  const captions = sliced.filter((c) => c.text !== "");

  // whisper's DTW sometimes emits a token pair out of order (and near a file's
  // end pins a whole run to the last timestamp). Un-ordered tokens scramble
  // createTikTokStyleCaptions' pages and make the active-word highlight jump
  // backwards, so clamp the sequence monotonic. Wide inversions mean the window
  // itself straddles a bad region — those still get reported.
  let clamped = 0;
  for (let i = 1; i < captions.length; i++) {
    if (captions[i].startMs < captions[i - 1].startMs) {
      const drift = captions[i - 1].startMs - captions[i].startMs;
      if (drift > 1500) {
        console.warn(
          `WARNING ${drift}ms caption inversion at ${JSON.stringify(captions[i].text)} ` +
            `— the window may straddle a bad transcript region`
        );
      }
      captions[i].startMs = captions[i - 1].startMs;
      clamped++;
    }
    if (captions[i].endMs < captions[i].startMs) captions[i].endMs = captions[i].startMs;
  }
  if (clamped) console.log(`clamped ${clamped} out-of-order caption token(s)`);

  // 3. props
  const props: MatchShortProps = {
    clipSrc: `shorts-src/${clipName}`,
    durationSec: cfg.endSec - cfg.startSec,
    captions,
    round: cfg.round,
    hook: cfg.hook,
    left: cfg.left,
    right: cfg.right,
    ...(cfg.captionY === undefined ? {} : { captionY: cfg.captionY }),
  };
  const propsPath = path.join(path.dirname(configPath), `${cfg.id}.props.json`);
  writeFileSync(propsPath, JSON.stringify(props, null, 2));
  console.log(
    `${cfg.id}: mezzanine + props ready ` +
      `(${(cfg.endSec - cfg.startSec).toFixed(1)}s, ${captions.length} caption tokens)`
  );
  if (flag === "--skip-render") return;

  // 4. render — concurrency/timeout settings per the render stability rules
  const { bundle } = await import("@remotion/bundler");
  const { renderMedia, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await bundle({
    entryPoint: path.join(process.cwd(), "src", "remotion", "index.ts"),
  });
  // bundle() copies ALL of public/ (13 GB by Oct 2026) into %TEMP% and never
  // removes it; a batch of renders filled C: to 0 bytes on 2026-10-15
  process.on("exit", () => rmSync(serveUrl, { recursive: true, force: true }));
  const inputProps = props as unknown as Record<string, unknown>;
  const composition = await selectComposition({ serveUrl, id: "MatchShort", inputProps });
  const outPath = path.join(outDir, `${cfg.id}.mp4`);
  let lastLoggedPct = -1;
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    crf: 18,
    pixelFormat: "yuv420p",
    concurrency: 6,
    offthreadVideoCacheSizeInBytes: 1024 * 1024 * 1024,
    timeoutInMilliseconds: 180000,
    x264Preset: "fast",
    outputLocation: outPath,
    inputProps,
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 10) * 10;
      if (pct > lastLoggedPct) {
        lastLoggedPct = pct;
        console.log(`${cfg.id} ${pct}%`);
      }
    },
  });
  console.log(`rendered ${outPath} (${(statSync(outPath).size / 1048576).toFixed(1)}MB)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
