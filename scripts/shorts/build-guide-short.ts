// Build one deck-guide short (First 40 landscape deck tech) from a cut config:
//   1. ffmpeg-cut [startSec, endSec] out of the source video at native 16:9,
//      scaled to 1080x608, into a mezzanine under public/shorts-src/
//   2. slice the full-video captions to the window, shift to short-relative ms,
//      merge whisper's BPE sub-word tokens, apply per-short fixes
//   3. find card mentions in the sliced captions and lay out fly-in windows
//   4. write the composition props JSON next to the config
//   5. bundle + render H.264 1080x1920@60 into exports/
//
//   npx tsx scripts/shorts/build-guide-short.ts <config.json> [--skip-render]
//   npx tsx scripts/shorts/build-guide-short.ts <config.json> --still <sec>
import { execFileSync } from "child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "fs";
import path from "path";
import ffmpegPath from "ffmpeg-static";
import type { Caption } from "@remotion/captions";
import type { GuideCardFlyin, GuideShortProps } from "../../src/remotion/shorts/guide-props";

export interface GuideShortConfig {
  /** kebab-case output name, e.g. "akali-silent-swing-8" */
  id: string;
  /** source deck-tech video */
  video: string;
  /** full-video captions JSON from transcribe.ts */
  captionsJson: string;
  /** cut window, absolute seconds in the source video */
  startSec: number;
  endSec: number;

  series: string;
  topic: string;
  hook: string;
  /** card art file for the title card (copied into public/shorts-src/cards) */
  thumbCard?: string;

  /**
   * Card renders that spring in when named. `match` = caption tokens (lowercase,
   * punctuation-stripped) that count as a mention; default [last word of name].
   * `holdMs` = minimum on-screen time per appearance (default 3000) — set it
   * higher when the mention leads into a rules read the card should cover.
   */
  cards?: { name: string; image: string; match?: string[]; side: "left" | "right"; holdMs?: number }[];

  /** case-insensitive whole-token regex fixes applied to caption text */
  wordFixes?: { from: string; to: string }[];
  /** multi-token fixes: consecutive tokens matching `phrase` are rewritten to `with` */
  phraseFixes?: { phrase: string; with: string }[];
  /** filler tokens dropped from captions only (audio untouched) */
  dropWords?: string[];
  captionY?: number;
}

const PUBLIC_SRC = path.join(process.cwd(), "public", "shorts-src");
/** Native 16:9 scaled to the composition's clip plate. */
const FULL_FRAME = "scale=1080:608";

async function main() {
  const [configPath, flag, flagArg] = process.argv.slice(2);
  if (!configPath)
    throw new Error("usage: build-guide-short.ts <config.json> [--skip-render | --still <sec>]");
  const cfg: GuideShortConfig = JSON.parse(readFileSync(configPath, "utf8"));
  const outDir = path.join(path.dirname(cfg.video), "exports");
  mkdirSync(path.join(PUBLIC_SRC, "cards"), { recursive: true });
  mkdirSync(outDir, { recursive: true });

  // 1. mezzanine cut (input-side -ss + re-encode = frame accurate)
  const clipName = `${cfg.id}.mp4`;
  execFileSync(
    ffmpegPath as unknown as string,
    [
      "-y",
      "-ss", String(cfg.startSec),
      "-t", String(cfg.endSec - cfg.startSec),
      "-i", cfg.video,
      "-vf", FULL_FRAME,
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
  // whisper emits BPE sub-word tokens (" Ak"+"ali", " Stell"+"acorn") — merge
  // each continuation (no leading space) into its word so captions highlight
  // whole words and the mention matching below works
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
  // a cut that starts on a sentence boundary keeps the previous sentence's
  // final "." as its own token — an orphan period on the first caption page
  while (captions.length && !/[a-z0-9]/i.test(captions[0].text)) captions.shift();

  // whisper's DTW sometimes emits a token pair out of order — clamp monotonic
  // so createTikTokStyleCaptions' pages don't scramble (see build-match-short).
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

  // 3. card fly-ins: find spoken mentions in the sliced captions, merge
  // mentions closer than 5s into one appearance of >= holdMs (default 3s)
  const flyins: GuideCardFlyin[] = [];
  const shortMs = (cfg.endSec - cfg.startSec) * 1000;
  for (const card of cfg.cards ?? []) {
    const fallback = norm(card.name.split(/\s+/).pop() ?? card.name);
    const matches = (card.match ?? [fallback]).map((m) => m.toLowerCase());
    const mentions = captions
      .filter((c) => matches.includes(norm(c.text)))
      .map((c) => c.startMs)
      .sort((a, b) => a - b);
    if (!mentions.length) {
      console.warn(`card "${card.name}": no mentions found in caption window`);
      continue;
    }
    // the tcgcsv renders are ~1000px; normalize to height 1000 so Chrome isn't
    // rescaling arbitrary sizes every frame
    const slug = path.basename(card.image).replace(/\.[^.]+$/, "");
    const outImg = path.join(PUBLIC_SRC, "cards", `${slug}.jpg`);
    execFileSync(
      ffmpegPath as unknown as string,
      ["-y", "-i", card.image, "-vf", "scale=-1:1000", outImg],
      { stdio: "pipe" }
    );
    const minHold = card.holdMs ?? 3000;
    const MAX_HOLD = 15000;
    // Longer holds shrink the visible gap between appearances: merge mentions
    // whose gap would leave the card off-screen for under ~2s, or it re-springs
    // twitchily right after dropping away.
    const mergeGap = Math.max(5000, minHold + 2000);
    let group: number[] = [];
    const flush = () => {
      if (!group.length) return;
      const start = Math.max(0, group[0] - 200);
      const end = Math.min(
        shortMs,
        Math.min(Math.max(group[group.length - 1] + 2600, start + minHold), start + MAX_HOLD)
      );
      flyins.push({
        src: `shorts-src/cards/${slug}.jpg`,
        name: card.name,
        startMs: start,
        durationMs: end - start,
        side: card.side,
      });
      group = [];
    };
    for (const m of mentions) {
      if (group.length && (m - group[group.length - 1] > mergeGap || m - group[0] > MAX_HOLD - 600)) flush();
      group.push(m);
    }
    flush();
    console.log(
      `card "${card.name}": ${mentions.length} mention(s) -> ` +
        `${flyins.filter((f) => f.name === card.name).length} fly-in(s)`
    );
  }

  // 4. props
  let thumbCardSrc: string | undefined;
  if (cfg.thumbCard) {
    const thumbFile = path.basename(cfg.thumbCard);
    copyFileSync(cfg.thumbCard, path.join(PUBLIC_SRC, "cards", thumbFile));
    thumbCardSrc = `shorts-src/cards/${thumbFile}`;
  }
  const props: GuideShortProps = {
    clipSrc: `shorts-src/${clipName}`,
    durationSec: cfg.endSec - cfg.startSec,
    captions,
    series: cfg.series,
    topic: cfg.topic,
    hook: cfg.hook,
    ...(thumbCardSrc === undefined ? {} : { thumbCardSrc }),
    flyins,
    ...(cfg.captionY === undefined ? {} : { captionY: cfg.captionY }),
  };
  const propsPath = path.join(path.dirname(configPath), `${cfg.id}.props.json`);
  writeFileSync(propsPath, JSON.stringify(props, null, 2));
  console.log(
    `${cfg.id}: mezzanine + props ready ` +
      `(${(cfg.endSec - cfg.startSec).toFixed(1)}s, ${captions.length} caption tokens)`
  );
  if (flag === "--skip-render") return;

  // 5. render — concurrency/timeout settings per the render stability rules
  const { bundle } = await import("@remotion/bundler");
  const { renderMedia, renderStill, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await bundle({
    entryPoint: path.join(process.cwd(), "src", "remotion", "index.ts"),
  });
  // bundle() copies ALL of public/ (13 GB by Oct 2026) into %TEMP% and never
  // removes it; a batch of renders filled C: to 0 bytes on 2026-10-15
  process.on("exit", () => rmSync(serveUrl, { recursive: true, force: true }));
  const inputProps = props as unknown as Record<string, unknown>;
  const composition = await selectComposition({ serveUrl, id: "GuideShort", inputProps });

  if (flag === "--still") {
    const atSec = Number(flagArg ?? 1);
    const stillPath = path.join(outDir, `${cfg.id}-still-${atSec}s.png`);
    await renderStill({
      composition,
      serveUrl,
      frame: Math.round(atSec * composition.fps),
      output: stillPath,
      inputProps,
      timeoutInMilliseconds: 180000,
    });
    console.log(`rendered still ${stillPath}`);
    return;
  }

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
