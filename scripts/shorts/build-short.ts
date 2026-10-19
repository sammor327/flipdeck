// Build one Vendetta card short from a cut config:
//   1. ffmpeg-cut the [startSec, endSec] window of the source video into a
//      small mezzanine clip under public/shorts-src/ (Remotion serves public/)
//   2. slice the full-video captions to the window, shift to short-relative ms,
//      apply per-short word fixes (whisper mangles card names)
//   3. write the composition props JSON next to the footage
//   4. bundle + render H.264 1080x1920@60 into exports/
//
//   npx tsx scripts/shorts/build-short.ts <config.json> [--skip-render]
import { execFileSync } from "child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "fs";
import path from "path";
import ffmpegPath from "ffmpeg-static";
import type { Caption } from "@remotion/captions";
import type { CardShortProps, LegendFlyin } from "../../src/remotion/shorts/props";

export interface ShortConfig {
  /** kebab-case output name, e.g. "ven-023-endless-riches" */
  id: string;
  /** source domain video */
  video: string;
  /** full-video captions JSON from transcribe.ts */
  captionsJson: string;
  /** cut window, absolute seconds in the source video */
  startSec: number;
  endSec: number;
  /** card art PNG */
  card: string;
  cardName: string;
  rating: number;
  /** case-insensitive whole-token regex fixes applied to caption text */
  wordFixes?: { from: string; to: string }[];
  /** multi-token fixes: consecutive tokens matching `phrase` are rewritten to `with` */
  phraseFixes?: { phrase: string; with: string }[];
  /** filler words whose tokens are dropped from captions (audio unaffected) */
  dropWords?: string[];
  /** champion renders that fly in when mentioned; token match against `match` (default: [name]) */
  legends?: { name: string; image: string; match?: string[] }[];
  /** 16:9 source re-stacked into the vertical review layout during the mezzanine cut.
   *  `background` is a 1080x1920 still (input 0); `filter` is an ffmpeg filter_complex
   *  where [1:v] is the source window and `inputs` (masks, looped stills) follow as [2:v]...,
   *  ending in [v]. Omit for pre-formatted vertical footage. */
  composite?: { background: string; filter: string; inputs?: string[] };
  /** caption block centre, default 690 (lower facecam) */
  captionY?: number;
  /** filler words removed from picture AND sound with hard jump cuts (e.g. ["um","uh"]).
   *  Needs word-accurate times: use a force-align.py captions file. */
  cutWords?: string[];
  /** absolute-second ranges a filler cut must never touch (an un-transcribed "woo!") */
  noCutRanges?: [number, number][];
  /** absolute-second ranges removed from picture AND sound with hard cuts (dead air inside a take) */
  cutRanges?: [number, number][];
  /** one-line caption pages (never wraps) */
  singleLineCaptions?: boolean;
  /** first-frames title card: text plus an optional square headshot still and the card art */
  thumb?: { text: string; headshot?: string; showCard?: boolean };
}

/** Keep-ranges (short-relative ms) after removing filler words with hard cuts. */
function fillerCuts(
  words: { text: string; startMs: number; endMs: number }[],
  cut: Set<string>,
  totalMs: number,
  isProtected: (a: number, b: number) => boolean = () => false
): { keep: [number, number][]; removed: [number, number][] } {
  const isFiller = (t: string) => cut.has(t.trim().toLowerCase().replace(/[^a-z']/g, ""));
  const removed: [number, number][] = [];
  for (let i = 0; i < words.length; i++) {
    if (!isFiller(words[i].text)) continue;
    // from just after the previous word to just before the next real word
    const prevEnd = i > 0 ? words[i - 1].endMs : 0;
    let j = i + 1;
    while (j < words.length && isFiller(words[j].text)) j++;
    const nextStart = j < words.length ? words[j].startMs : totalMs;
    // start AT the filler, not at the previous word's end: the gap before it can
    // hold sounds whisper never transcribed ("woo!"), and those stay
    const a = Math.max(prevEnd + 20, words[i].startMs - 30);
    const b = Math.min(nextStart - 60, totalMs);
    if (b - a >= 120 && !isProtected(a, b)) removed.push([a, b]);
    i = j - 1;
  }
  const keep: [number, number][] = [];
  let t = 0;
  for (const [a, b] of removed) {
    if (a > t) keep.push([t, a]);
    t = b;
  }
  if (t < totalMs) keep.push([t, totalMs]);
  return { keep, removed };
}

const PUBLIC_SRC = path.join(process.cwd(), "public", "shorts-src");

async function main() {
  const [configPath, flag] = process.argv.slice(2);
  if (!configPath) throw new Error("usage: build-short.ts <config.json> [--skip-render]");
  const cfg: ShortConfig = JSON.parse(readFileSync(configPath, "utf8"));
  const outDir = path.join(path.dirname(cfg.video), "exports");
  mkdirSync(path.join(PUBLIC_SRC, "cards"), { recursive: true });
  mkdirSync(outDir, { recursive: true });

  // 1. mezzanine cut (input-side -ss + re-encode = frame accurate); filler
  //    cuts, when configured, run as a second pass once the captions say where
  const clipName = `${cfg.id}.mp4`;
  const hardCuts = Boolean(cfg.cutWords?.length || cfg.cutRanges?.length);
  const fullClip = path.join(PUBLIC_SRC, hardCuts ? `${cfg.id}.full.mp4` : clipName);
  execFileSync(
    ffmpegPath as unknown as string,
    [
      "-y",
      ...(cfg.composite ? ["-loop", "1", "-i", cfg.composite.background] : []),
      "-ss", String(cfg.startSec),
      "-t", String(cfg.endSec - cfg.startSec),
      "-i", cfg.video,
      ...(cfg.composite?.inputs ?? []).flatMap((p) => ["-loop", "1", "-i", p]),
      ...(cfg.composite
        ? ["-filter_complex", cfg.composite.filter, "-map", "[v]", "-map", "1:a", "-shortest", "-r", "60"]
        : []),
      "-c:v", "libx264",
      "-preset", "veryfast",
      "-crf", "16",
      "-pix_fmt", "yuv420p",
      "-c:a", "aac",
      "-b:a", "192k",
      fullClip,
    ],
    { stdio: "pipe" }
  );

  // 2. caption slice + fixes
  const full = JSON.parse(readFileSync(cfg.captionsJson, "utf8")) as {
    offsetSec: number;
    captions: Caption[];
  };
  const startMs = (cfg.startSec - full.offsetSec) * 1000;
  const endMs = (cfg.endSec - full.offsetSec) * 1000;
  const fixes = (cfg.wordFixes ?? []).map((f) => ({
    re: new RegExp(f.from, "gi"),
    to: f.to,
  }));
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
  // whisper emits BPE sub-word tokens (" j"+"inx", " cost"+"ed") — merge each
  // continuation (no leading space) into its word so captions highlight whole
  // words and name matching works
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
  // 2a. hard cuts around filler words: picture and sound both lose the "um",
  //     and every caption token after a cut moves earlier by the time removed
  let durationSec = cfg.endSec - cfg.startSec;
  if (hardCuts) {
    const totalMs = durationSec * 1000;
    const protect = (cfg.noCutRanges ?? []).map(([a, b]) => [(a - cfg.startSec) * 1000, (b - cfg.startSec) * 1000]);
    const fillers = fillerCuts(
      mergedWords,
      new Set((cfg.cutWords ?? []).map((w) => w.toLowerCase())),
      totalMs,
      (a, b) => protect.some(([p, q]) => a < q && b > p)
    ).removed;
    // explicit dead-air ranges join the filler cuts; overlapping ranges merge
    const ranges = (cfg.cutRanges ?? []).map(
      ([a, b]) => [Math.max(0, (a - cfg.startSec) * 1000), Math.min(totalMs, (b - cfg.startSec) * 1000)] as [number, number]
    );
    const removed: [number, number][] = [];
    for (const r of [...fillers, ...ranges].filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0])) {
      const last = removed[removed.length - 1];
      if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
      else removed.push([r[0], r[1]]);
    }
    const keep: [number, number][] = [];
    let t0 = 0;
    for (const [a, b] of removed) {
      if (a > t0) keep.push([t0, a]);
      t0 = b;
    }
    if (t0 < totalMs) keep.push([t0, totalMs]);
    const shift = (t: number) => t - removed.filter(([, b]) => b <= t).reduce((s, [a, b]) => s + (b - a), 0);
    const inside = (t: number) => removed.some(([a, b]) => t >= a && t < b);
    const keptWords = mergedWords
      .filter((c) => !inside(c.startMs))
      .map((c) => ({ ...c, startMs: shift(c.startMs), endMs: Math.max(shift(c.startMs) + 40, shift(c.endMs)), timestampMs: null }));
    mergedWords.length = 0;
    mergedWords.push(...keptWords);
    const n = keep.length;
    const parts = keep
      .map(([a, b], i) => {
        const s = (a / 1000).toFixed(3), e = (b / 1000).toFixed(3), d = ((b - a) / 1000).toFixed(3);
        return (
          `[0:v]trim=start=${s}:end=${e},setpts=PTS-STARTPTS[v${i}];` +
          `[0:a]atrim=start=${s}:end=${e},asetpts=PTS-STARTPTS,` +
          `afade=t=in:d=0.01,afade=t=out:st=${Math.max(0, Number(d) - 0.01).toFixed(3)}:d=0.01[a${i}];`
        );
      })
      .join("");
    const concatIn = keep.map((_, i) => `[v${i}][a${i}]`).join("");
    execFileSync(
      ffmpegPath as unknown as string,
      [
        "-y", "-i", fullClip,
        "-filter_complex", `${parts}${concatIn}concat=n=${n}:v=1:a=1[v][a]`,
        "-map", "[v]", "-map", "[a]",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k",
        path.join(PUBLIC_SRC, clipName),
      ],
      { stdio: "pipe" }
    );
    durationSec = keep.reduce((s, [a, b]) => s + (b - a), 0) / 1000;
    console.log(`filler cuts: ${removed.length} removed (${((totalMs / 1000) - durationSec).toFixed(2)}s), ${n} pieces`);
  }

  const sliced = mergedWords
    .filter((c) => !drop.has(c.text.trim().toLowerCase().replace(/[.,!?]+$/, "")))
    .map((c) => ({ ...c, text: fixes.reduce((t, f) => t.replace(f.re, f.to), c.text) }));
  // phrase fixes: replace runs of tokens; surplus replacement words go on the
  // last token, surplus tokens are blanked and dropped below
  for (const pf of cfg.phraseFixes ?? []) {
    const words = pf.phrase.split(/\s+/).map(norm);
    const repl = pf.with.split(/\s+/);
    for (let i = 0; i <= sliced.length - words.length; i++) {
      if (!words.every((w, k) => norm(sliced[i + k].text) === w)) continue;
      for (let k = 0; k < words.length; k++) sliced[i + k].text = k < repl.length ? ` ${repl[k]}` : "";
      if (repl.length > words.length) sliced[i + words.length - 1].text += ` ${repl.slice(words.length).join(" ")}`;
    }
  }
  const captions = sliced.filter((c) => c.text !== "");

  // 2b. legend fly-ins: find spoken mentions in the sliced captions, merge
  // mentions closer than 5s into one appearance of >= 3s
  const flyins: LegendFlyin[] = [];
  const shortMs = durationSec * 1000;
  if (cfg.legends?.length) mkdirSync(path.join(PUBLIC_SRC, "legends"), { recursive: true });
  (cfg.legends ?? []).forEach((legend, lane) => {
    const matches = (legend.match ?? [legend.name]).map((m) => m.toLowerCase());
    const mentions = captions
      .filter((c) => matches.includes(norm(c.text)))
      .map((c) => c.startMs)
      .sort((a, b) => a - b);
    if (!mentions.length) {
      console.warn(`legend "${legend.name}": no mentions found in caption window`);
      return;
    }
    // the source renders are ~4K PNGs — downscale once so Chrome isn't
    // rescaling 90MB of pixels every frame
    const outImg = path.join(PUBLIC_SRC, "legends", `${legend.name}.png`);
    execFileSync(
      ffmpegPath as unknown as string,
      ["-y", "-i", legend.image, "-vf", "scale=-1:1000", outImg],
      { stdio: "pipe" }
    );
    // Cap each appearance at 12s so dense mention runs (a 30s riff on one
    // champion) become a couple of appearances instead of one stale hang.
    const MAX_HOLD = 12000;
    let group: number[] = [];
    const flush = () => {
      if (!group.length) return;
      const start = Math.max(0, group[0] - 200);
      const end = Math.min(shortMs, Math.min(Math.max(group[group.length - 1] + 2600, start + 3000), start + MAX_HOLD));
      flyins.push({
        src: `shorts-src/legends/${legend.name}.png`,
        name: legend.name,
        startMs: start,
        durationMs: end - start,
        lane: lane % 2,
      });
      group = [];
    };
    for (const m of mentions) {
      if (group.length && (m - group[group.length - 1] > 5000 || m - group[0] > MAX_HOLD - 600)) flush();
      group.push(m);
    }
    flush();
    console.log(`legend "${legend.name}": ${mentions.length} mention(s) -> ${flyins.filter((f) => f.name === legend.name).length} fly-in(s)`);
  });

  // 3. props
  const cardFile = path.basename(cfg.card);
  copyFileSync(cfg.card, path.join(PUBLIC_SRC, "cards", cardFile));
  let thumb: CardShortProps["thumb"];
  if (cfg.thumb) {
    let headshotSrc: string | undefined;
    if (cfg.thumb.headshot) {
      mkdirSync(path.join(PUBLIC_SRC, "thumbs"), { recursive: true });
      const hs = `${cfg.id}-${path.basename(cfg.thumb.headshot)}`;
      copyFileSync(cfg.thumb.headshot, path.join(PUBLIC_SRC, "thumbs", hs));
      headshotSrc = `shorts-src/thumbs/${hs}`;
    }
    thumb = {
      text: cfg.thumb.text,
      headshotSrc,
      cardSrc: cfg.thumb.showCard === false ? undefined : `shorts-src/cards/${cardFile}`,
    };
  }
  const props: CardShortProps = {
    clipSrc: `shorts-src/${clipName}`,
    cardSrc: `shorts-src/cards/${cardFile}`,
    cardName: cfg.cardName,
    rating: cfg.rating,
    durationSec,
    captions,
    flyins,
    ...(cfg.captionY !== undefined ? { captionY: cfg.captionY } : {}),
    ...(cfg.singleLineCaptions ? { singleLineCaptions: true } : {}),
    ...(thumb ? { thumb } : {}),
  };
  const propsPath = path.join(path.dirname(configPath), `${cfg.id}.props.json`);
  writeFileSync(propsPath, JSON.stringify(props, null, 2));
  console.log(`mezzanine + props ready (${captions.length} caption tokens)`);
  if (flag === "--skip-render") return;

  // 4. render
  const { bundle } = await import("@remotion/bundler");
  const { renderMedia, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await bundle({
    entryPoint: path.join(process.cwd(), "src", "remotion", "index.ts"),
  });
  // bundle() copies ALL of public/ (13 GB by Oct 2026) into %TEMP% and never
  // removes it; a batch of renders filled C: to 0 bytes on 2026-10-15
  process.on("exit", () => rmSync(serveUrl, { recursive: true, force: true }));
  const inputProps = props as unknown as Record<string, unknown>;
  const composition = await selectComposition({ serveUrl, id: "CardShort", inputProps });
  const outPath = path.join(outDir, `${cfg.id}.mp4`);
  let lastLoggedPct = -1;
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    crf: 18,
    pixelFormat: "yuv420p",
    // 32-core default concurrency (16 tabs) made the compositor decode 16
    // positions of the 60fps clip at once and its frame cache OOMed — cap both.
    // Encoder contention then pushed font loads past the default 28s
    // delayRender timeout, hence the long timeout + fast preset.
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
        console.log(`${pct}%`);
      }
    },
  });
  console.log(`\nrendered ${outPath} (${(statSync(outPath).size / 1048576).toFixed(1)}MB)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
