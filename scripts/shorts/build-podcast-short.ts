// Build one Winning Point podcast short from a cut config:
//   1. map the (possibly multi-segment) program-time window onto one output
//      timeline — interior trims make jump-cuts, which are native to the format
//   2. compute the active-speaker timeline from per-feed mic envelopes
//      (speaker-activity.ts output), applying per-shot crop overrides
//   3. ffmpeg-cut a video-only mezzanine per feed (offset-corrected, segments
//      concatenated) plus the program-mix audio into public/shorts-src/
//   4. slice the program captions per segment, merge BPE sub-words, strip
//      speaker dashes + [laughter] annotations, apply word/phrase fixes
//   5. resolve card inserts + sfx (atPhrase anchors -> ms), stage art,
//      thumbnail assets, and music
//   6. write props JSON and bundle + render 1080x1920@60 into exports/
//
//   npx tsx scripts/shorts/build-podcast-short.ts <config.json> [--skip-render|--cuts-only]
import { execFileSync } from "child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, unlinkSync, writeFileSync } from "fs";
import path from "path";
import ffmpegPath from "ffmpeg-static";
import type { Caption } from "@remotion/captions";
import type {
  CardInsert,
  InsertType,
  PanelData,
  PodcastFeed,
  PodcastShortProps,
  SoundEffect,
  SpeakerCut,
} from "../../src/remotion/shorts/podcast-props";

interface FeedConfig {
  name: string;
  video: string;
  cropX?: number;
  cropY?: number;
  zoom?: number;
  /**
   * Frame rate the mezzanine is conformed to (default 30). Talent cameras
   * record 30 fps or worse inside 60 fps files (EP67: Charmer 30 fps content
   * in 60 fps with dropped frames, Blevins about 40 fps of real frames in 60),
   * and the 60 fps render showed every irregular repeat: 13 to 20 off-rhythm
   * frames a second, which read as choppy (WP67 shorts 01, 03, 04, 08 were
   * struck). Resampled to a steady 30, every frame doubles evenly in the 60
   * fps render. Set 60 only for a camera scripts/wp/feed-preflight.js shows as
   * true 60 fps.
   */
  fps?: number;
  /**
   * Seconds the camera's picture runs late against its own sound (default 0).
   * The audio offset lines the sound up with the program; this takes the
   * picture from that much later in the file so lips match. WP69: measured
   * against the program's 3-up tiles (Output 1), Blevins 0.10, Charmer 0.067.
   */
  videoLagSec?: number;
  /**
   * Drop repeated frames (mpdecimate) before the steady `fps`, so the conform picks a
   * new picture for every output frame. C9 ARAM ATEM ISOs: 30 fps cameras inside 59.94 fps
   * files with irregular repeats showed a hitch every half second (Sam's "jump" notes,
   * 2026-12-03); the Nack/Yamato camera holds about 50 real fps.
   */
  decimate?: boolean;
  /**
   * The picture's steady rate before the mezzanine is written at `fps`: contentFps 30 with
   * fps 60 stores every frame twice, so a 60 fps render asks for an exact frame. A 30 fps
   * mezzanine in a 60 fps render is asked for times halfway between two frames, and float
   * rounding flips between them: the half-second hitch in the C9 ARAM G2 round 1 Shorts.
   */
  contentFps?: number;
}

interface SegmentConfig {
  startSec: number;
  endSec: number;
}

/** Per-shot crop fix, keyed by PROGRAM time (stable across re-trims). Applies
 * to the speaker cut whose program-time interval contains tSec. */
interface CropKeyframe {
  feed: string;
  tSec: number;
  cropX?: number;
  cropY?: number;
  zoom?: number;
  /** punch-in: the shot opens at this zoom and eases to `zoom` */
  zoomFrom?: number;
  /** ms the zoomFrom -> zoom move takes (default 250); the shot's length for a slow push-in */
  zoomEaseMs?: number;
}

interface InsertConfig {
  type: InsertType;
  cards?: string[];
  text?: string;
  bg?: string;
  /** anchor: first caption token run matching this phrase (normalized) */
  atPhrase?: string;
  /** or absolute program seconds */
  startSec?: number;
  /** or the end of the speech: the insert plays in the tail (an end card) */
  atEnd?: boolean;
  durationMs?: number;
  label?: string;
  /** stack: when each card lands, as caption phrases (the first card lands at the insert start) */
  cardPhrases?: string[];
  landscape?: boolean[];
  layout?: "full" | "split";
  /** flip: the face-down card turns over at this phrase */
  flipAtPhrase?: string;
  /** panel data; image fields are local paths, staged like cards */
  panel?: PanelData;
  /** bubble: the cut-out head image and whose mic drives its mouth */
  head?: string;
  mouthFeed?: string;
  /** fly: the image that flies up */
  image?: string;
  /** takeover: one tag per card */
  tags?: string[];
  /** takeover: hue turn in degrees, starting at this phrase (default 0.6 s in) */
  hueShift?: number;
  hueAtPhrase?: string;
  /** split: crop for the speaker panel */
  speakerCrop?: { cropX?: number; cropY?: number; zoom?: number };
  /** drop: landing point (canvas px, bottom centre of the image) and width */
  dropX?: number;
  dropY?: number;
  dropW?: number;
  /** hide the captions while this insert is up */
  hideCaptions?: boolean;
  /** sheet: card width (default 920) */
  sheetW?: number;
  /** grade: how far the red tint goes by the end, 0..1 */
  strength?: number;
}

interface SfxConfig {
  file: string;
  atPhrase?: string;
  startSec?: number;
  volume?: number;
}

export interface PodcastCutConfig {
  id: string;
  /** program feed video (mix audio source) */
  programVideo: string;
  /** full-video captions JSON from transcribe.ts (program feed) */
  captionsJson: string;
  /** speaker-activity.json from speaker-activity.ts */
  activityJson: string;
  /** cut window on the PROGRAM timeline — either one continuous window... */
  startSec?: number;
  endSec?: number;
  /** ...or multiple segments (interior trims; concatenated in order) */
  segments?: SegmentConfig[];
  feeds: FeedConfig[];
  cropKeyframes?: CropKeyframe[];
  /**
   * Force a feed on camera over a PROGRAM-time range, overriding the envelope
   * argmax. For asides the flicker-merge would otherwise swallow: a reaction
   * line shorter than minCutMs gets absorbed into the previous shot even when
   * that speaker is the loudest one in the window (EP58: cas's "He's a little
   * rat" under blevins' Kennen rant). Overridden runs are never absorbed.
   */
  speakerOverrides?: { feed: string; fromSec: number; toSec: number }[];
  wordFixes?: { from: string; to: string }[];
  phraseFixes?: { phrase: string; with: string }[];
  dropWords?: string[];
  inserts?: InsertConfig[];
  /** first-frames thumbnail (feed/grid image) */
  thumb?: {
    text: string; headshot?: string; card?: string; style?: "wp" | "tes"; kicker?: string; topic?: string; accent?: string;
    logos?: string[]; chitOnBack?: string; faces?: string[]; heroImage?: string;
    longform?: string; cards?: string[]; heroBare?: string; noArrows?: boolean;
  };
  /** caption pages inside these PROGRAM-time windows render bigger: [fromSec, toSec, scale] */
  bigCaptions?: [number, number, number][];
  /** looped music bed under the speech */
  music?: { file: string; volume?: number };
  sfx?: SfxConfig[];
  captionY?: number;
  /** caption page span in ms (default 1500); lower = tighter word-to-speech sync */
  captionWindowMs?: number;
  /** minimum speaker-cut length; shorter runs merge into the previous cut */
  minCutMs?: number;
  /** seconds held after the last word for an end card (silent; music comes from the post-mix) */
  tailSec?: number;
  /** corner logo, public/-relative (default the WP logo); "brand/tes-logo.png" for TES-channel Shorts */
  logoSrc?: string;
  /** render frame rate (default 60); 50 with fps-25 feeds for 50p cameras (C9 ARAM ATEM ISOs) */
  renderFps?: number;
}

const PUBLIC_SRC = path.join(process.cwd(), "public", "shorts-src");
const INSERT_DEFAULT_MS: Record<InsertType, number> = {
  takeover: 5000,
  sheet: 6500,
  split: 8000,
  graphic: 3200,
  panel: 4000,
  flip: 3000,
  stack: 6000,
  bubble: 3000,
  fly: 4000,
  drop: 2500,
  grade: 3000,
};

const norm = (t: string) => t.trim().toLowerCase().replace(/[^a-z0-9']/g, "");

function ffmpeg(args: string[]) {
  execFileSync(ffmpegPath as unknown as string, args, { stdio: "pipe" });
}

/** Stage an image into public/shorts-src, downscaled once. */
function stageImage(src: string, subdir: string, maxH: number): string {
  mkdirSync(path.join(PUBLIC_SRC, subdir), { recursive: true });
  const name = path.basename(src).replace(/\.[a-z]+$/i, "") + ".png";
  const out = path.join(PUBLIC_SRC, subdir, name);
  ffmpeg(["-y", "-i", src, "-vf", `scale=-1:'min(${maxH},ih)'`, out]);
  return `shorts-src/${subdir}/${name}`;
}

function speakerTimeline(
  cfg: PodcastCutConfig,
  segments: SegmentConfig[],
  activity: {
    windowMs: number;
    feeds: Record<string, { offsetSec: number; envelope: number[] }>;
  }
): SpeakerCut[] {
  const win = activity.windowMs;
  const names = cfg.feeds.map((f) => f.name);
  // program-time sample points across all segments, in output order
  const samples: { progSec: number }[] = [];
  for (const seg of segments) {
    // the epsilon stops float noise (19.64 s / 40 ms = 491.0000001) adding a window per
    // segment, which put every speaker cut after a join 40 ms late (WP72 cut-audit FLASH)
    const n = Math.ceil(((seg.endSec - seg.startSec) * 1000) / win - 1e-6);
    for (let i = 0; i < n; i++) samples.push({ progSec: seg.startSec + (i * win) / 1000 });
  }
  const n = samples.length;
  const level = names.map((name) => {
    const feed = activity.feeds[name];
    if (!feed) throw new Error(`feed "${name}" missing from activity json`);
    const env = feed.envelope;
    const raw = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const idx = Math.round(((samples[i].progSec - feed.offsetSec) * 1000) / win);
      raw[i] = idx >= 0 && idx < env.length ? env[idx] : 0;
    }
    const smooth = new Float32Array(n);
    const R = 3; // +-120ms
    for (let i = 0; i < n; i++) {
      let s = 0;
      let c = 0;
      for (let k = Math.max(0, i - R); k <= Math.min(n - 1, i + R); k++) {
        s += raw[k];
        c++;
      }
      smooth[i] = s / c;
    }
    return smooth;
  });

  const THRESH = 0.02;
  const active: number[] = new Array(n);
  let current = -1;
  for (let i = 0; i < n; i++) {
    let best = -1;
    let bestV = THRESH;
    for (let f = 0; f < names.length; f++) {
      if (level[f][i] > bestV) {
        bestV = level[f][i];
        best = f;
      }
    }
    if (best !== -1) current = best;
    active[i] = current;
  }
  const first = active.find((a) => a !== -1) ?? 0;
  for (let i = 0; i < n && active[i] === -1; i++) active[i] = first;

  // forced shots win over the argmax, and are pinned so the flicker-merge
  // below can't absorb them back into the neighbouring shot
  // locked[i] = 1 + the index of the override that pins sample i (0 = free), so two
  // overrides on the same feed stay two shots and a cropKeyframe can reach the second
  // (WP72 07: a punch-in on Blevins's last line)
  const locked = new Array<number>(n).fill(0);
  for (const [k, ov] of (cfg.speakerOverrides ?? []).entries()) {
    const f = names.indexOf(ov.feed);
    if (f === -1) throw new Error(`speakerOverride feed "${ov.feed}" is not in feeds[]`);
    let hit = 0;
    for (let i = 0; i < n; i++) {
      if (samples[i].progSec < ov.fromSec || samples[i].progSec >= ov.toSec) continue;
      active[i] = f;
      locked[i] = k + 1;
      hit++;
    }
    if (hit === 0)
      console.warn(
        `speakerOverride ${ov.feed} ${ov.fromSec}-${ov.toSec}s: no samples in range — skipped`
      );
  }

  // runs -> merge short ones into the previous run
  const minMs = cfg.minCutMs ?? 1100;
  const runs: { f: number; from: number; to: number; pinned: number }[] = [];
  for (let i = 0; i < n; i++) {
    const last = runs[runs.length - 1];
    if (last && last.f === active[i] && last.pinned === locked[i]) last.to = i + 1;
    else runs.push({ f: active[i], from: i, to: i + 1, pinned: locked[i] });
  }
  const merged: typeof runs = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && !r.pinned && !last.pinned && (r.to - r.from) * win < minMs) {
      last.to = r.to; // absorb the flicker into the previous shot
    } else if (last && last.f === r.f && last.pinned === r.pinned) {
      // a pinned run stays its own shot even on the same feed, so a
      // cropKeyframe can reframe one trim segment (WP69 03: Blevins drifted
      // 440 px between two segments of the same camera)
      last.to = r.to;
    } else {
      merged.push({ ...r });
    }
  }
  const durMs = segments.reduce((s, x) => s + (x.endSec - x.startSec) * 1000, 0);
  return merged.map((r) => {
    const cut: SpeakerCut = {
      feed: names[r.f],
      fromMs: r.from * win,
      toMs: Math.min(durMs, r.to * win),
    };
    // per-shot crop override: keyframe whose program time falls inside this
    // cut (compare in program space via the sample list)
    const kf = (cfg.cropKeyframes ?? []).find((k) => {
      if (k.feed !== cut.feed) return false;
      const a = samples[r.from]?.progSec;
      const b = samples[Math.min(n - 1, r.to - 1)]?.progSec;
      return a !== undefined && k.tSec >= a - win / 1000 && k.tSec <= b + win / 1000;
    });
    if (kf) {
      if (kf.cropX !== undefined) cut.cropX = kf.cropX;
      if (kf.cropY !== undefined) cut.cropY = kf.cropY;
      if (kf.zoom !== undefined) cut.zoom = kf.zoom;
      if (kf.zoomFrom !== undefined) cut.zoomFrom = kf.zoomFrom;
      if (kf.zoomEaseMs !== undefined) cut.zoomEaseMs = kf.zoomEaseMs;
    }
    return cut;
  });
}

async function main() {
  const [configPath, flag] = process.argv.slice(2);
  if (!configPath) throw new Error("usage: build-podcast-short.ts <config.json> [--skip-render|--cuts-only]");
  const cfg: PodcastCutConfig = JSON.parse(readFileSync(configPath, "utf8"));
  const outDir = path.join(path.dirname(path.dirname(configPath)), "exports");
  mkdirSync(PUBLIC_SRC, { recursive: true });
  mkdirSync(outDir, { recursive: true });

  const segments: SegmentConfig[] =
    cfg.segments ??
    (cfg.startSec !== undefined && cfg.endSec !== undefined
      ? [{ startSec: cfg.startSec, endSec: cfg.endSec }]
      : (() => {
          throw new Error("config needs segments[] or startSec/endSec");
        })());
  const dur = segments.reduce((s, x) => s + (x.endSec - x.startSec), 0);
  const cutsOnly = flag === "--cuts-only";

  // 1+2. active-speaker timeline over the output timeline
  const activity = JSON.parse(readFileSync(cfg.activityJson, "utf8"));
  const cuts = speakerTimeline(cfg, segments, activity);
  console.log(
    `segments: ${segments.map((s) => `${s.startSec}-${s.endSec}`).join(" + ")} = ${dur.toFixed(1)}s`
  );
  console.log(
    "speaker timeline:",
    cuts
      .map(
        (c) =>
          `${c.feed}@${(c.fromMs / 1000).toFixed(1)}-${(c.toMs / 1000).toFixed(1)}s` +
          (c.cropX !== undefined || c.zoom !== undefined ? "*" : "")
      )
      .join("  ")
  );

  // 3. mezzanines: mix audio (atrim+concat in one pass) + video-only per feed
  const mixName = `${cfg.id}-mix.m4a`;
  if (!cutsOnly) {
    const parts = segments
      .map(
        (s, i) =>
          `[0:a]atrim=start=${s.startSec}:end=${s.endSec},asetpts=PTS-STARTPTS[a${i}]`
      )
      .join(";");
    const joins = segments.map((_, i) => `[a${i}]`).join("");
    ffmpeg([
      "-y",
      "-i", cfg.programVideo,
      "-filter_complex", `${parts};${joins}concat=n=${segments.length}:v=0:a=1[out]`,
      "-map", "[out]",
      "-c:a", "aac",
      "-b:a", "192k",
      path.join(PUBLIC_SRC, mixName),
    ]);
  }
  const usedFeeds = cfg.feeds.filter((f) => cuts.some((c) => c.feed === f.name));
  const feeds: PodcastFeed[] = [];
  for (const f of usedFeeds) {
    const offset = activity.feeds[f.name].offsetSec;
    const clipName = `${cfg.id}-${f.name}.mp4`;
    if (!cutsOnly) {
      // frame-accurate part per segment (input-side -ss + re-encode), then
      // lossless concat (identical encode params)
      const partPaths: string[] = [];
      for (let i = 0; i < segments.length; i++) {
        const s = segments[i];
        const part = path.join(PUBLIC_SRC, `${cfg.id}-${f.name}-p${i}.mp4`);
        ffmpeg([
          "-y",
          "-ss", String(s.startSec - offset + (f.videoLagSec ?? 0)),
          "-t", String(s.endSec - s.startSec),
          "-i", f.video,
          // video only: ATEM ISO files carry a timecode track that the mp4 muxer copies as a
          // data stream, and Remotion's compositor then fails with "No frame found at position"
          // (C9 ARAM G2 Shorts, 2026-12-02)
          "-map", "0:v:0",
          "-an",
          "-dn",
          "-map_metadata", "-1",
          "-write_tmcd", "0",
          // steady frame rate first (see FeedConfig.fps), then the 1920x1080
          // frame PodcastShort crops assume (EP67's Blevins recording is
          // 640x360; a no-op for feeds already at 1080p)
          // tpad + -frames:v: every part is EXACTLY its segment's frame count. mpdecimate + fps=30 ends
          // a 3.6 s part on a whole 30 fps picture (218 frames at 60, not 216), and the concat then
          // put each later join 2+ frames after the composition's cut: every cut opened on frames of
          // the previous segment (C9 ARAM G2 Shorts round 4, Sam: "one frame from earlier in the footage")
          "-vf", `${f.decimate ? "mpdecimate," : ""}${f.contentFps ? `fps=${f.contentFps},` : ""}fps=${f.fps ?? 30},tpad=stop_mode=clone:stop=4,scale=1920:1080:flags=lanczos`,
          "-frames:v", String(Math.round((s.endSec - s.startSec) * (f.fps ?? 30))),
          "-c:v", "libx264",
          "-preset", "veryfast",
          "-crf", "16",
          "-pix_fmt", "yuv420p",
          part,
        ]);
        partPaths.push(part);
      }
      const outClip = path.join(PUBLIC_SRC, clipName);
      if (partPaths.length === 1) {
        if (existsSync(outClip)) unlinkSync(outClip);
        execFileSync("cmd", ["/c", "move", "/y", partPaths[0], outClip], { stdio: "pipe" });
      } else {
        const listPath = path.join(PUBLIC_SRC, `${cfg.id}-${f.name}-parts.txt`);
        writeFileSync(listPath, partPaths.map((p) => `file '${p.replace(/\\/g, "/")}'`).join("\n"));
        ffmpeg(["-y", "-f", "concat", "-safe", "0", "-i", listPath, "-c", "copy", outClip]);
        for (const p of partPaths) unlinkSync(p);
        unlinkSync(listPath);
      }
      console.log(`mezzanine ${clipName} (offset ${offset}s, ${segments.length} part(s))`);
    }
    feeds.push({
      name: f.name,
      src: `shorts-src/${clipName}`,
      cropX: f.cropX ?? 960,
      cropY: f.cropY ?? 460,
      zoom: f.zoom ?? 1.35,
    });
  }

  // 4. captions: per-segment slice -> output timeline, then cleanup + fixes
  const full = JSON.parse(readFileSync(cfg.captionsJson, "utf8")) as {
    offsetSec: number;
    captions: Caption[];
  };
  const windowed: Caption[] = [];
  let outOffsetMs = 0;
  for (const seg of segments) {
    const startMs = (seg.startSec - full.offsetSec) * 1000;
    const endMs = (seg.endSec - full.offsetSec) * 1000;
    for (const c of full.captions) {
      if (c.startMs < startMs || c.startMs >= endMs) continue;
      windowed.push({
        ...c,
        startMs: c.startMs - startMs + outOffsetMs,
        endMs: Math.min(c.endMs - startMs + outOffsetMs, outOffsetMs + (endMs - startMs)),
        timestampMs: c.timestampMs === null ? null : c.timestampMs - startMs + outOffsetMs,
      });
    }
    outOffsetMs += endMs - startMs;
  }
  const mergedWords: Caption[] = [];
  for (const c of windowed) {
    const last = mergedWords[mergedWords.length - 1];
    if (last && !c.text.startsWith(" ")) {
      last.text += c.text;
      last.endMs = c.endMs;
    } else {
      mergedWords.push({ ...c });
    }
  }
  const fixes = (cfg.wordFixes ?? []).map((f) => ({ re: new RegExp(f.from, "gi"), to: f.to }));
  const drop = new Set((cfg.dropWords ?? []).map((w) => w.toLowerCase()));
  const sliced = mergedWords
    .map((c) => {
      // strip whisper speaker dashes FIRST ("-[laughs]" hides the bracket),
      // then drop annotation-only tokens like "[laughter]" / "(chuckling)"
      const t = c.text.replace(/^(\s*)-+/, "$1");
      return { ...c, text: /^\s*[\[(].*[\])]?\s*$/.test(t) ? "" : t };
    })
    .filter((c) => c.text.trim() !== "")
    .filter((c) => !drop.has(c.text.trim().toLowerCase().replace(/[.,!?]+$/, "")))
    .map((c) => ({ ...c, text: fixes.reduce((t, f) => t.replace(f.re, f.to), c.text) }));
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

  const anchorMs = (atPhrase?: string, startSec?: number): number | undefined => {
    if (typeof startSec === "number") {
      // program seconds -> output seconds
      let off = 0;
      for (const seg of segments) {
        if (startSec >= seg.startSec && startSec < seg.endSec)
          return (off + (startSec - seg.startSec)) * 1000;
        off += seg.endSec - seg.startSec;
      }
      return undefined;
    }
    if (!atPhrase) return undefined;
    const words = atPhrase.split(/\s+/).map(norm);
    for (let i = 0; i <= captions.length - words.length; i++) {
      if (words.every((w, k) => norm(captions[i + k].text) === w)) {
        return Math.max(0, captions[i].startMs - 150);
      }
    }
    return undefined;
  };

  // 5. inserts + thumb + music + sfx
  const tail = cfg.tailSec ?? 0;
  const stage = (p: string, sub = "cards", maxH = 1000) => (cutsOnly ? p : stageImage(p, sub, maxH));
  const stagePanel = (d: PanelData): PanelData => {
    if (d.kind === "top8") return { ...d, rows: d.rows.map((r) => ({ ...r, icon: stage(r.icon, "legends", 300) })) };
    if (d.kind === "bans") return { ...d, logo: stage(d.logo, "logos", 400), cards: d.cards.map((c) => stage(c, "cards", 500)) };
    if (d.kind === "player")
      return { ...d, photo: stage(d.photo, "players", 1400), lines: d.lines.map((l) => ({ ...l, icon: l.icon ? stage(l.icon, "legends", 300) : undefined })) };
    const card = (c: string) => (c.startsWith("token:") ? c : stage(c));
    if (d.kind === "set") return { ...d, logo: stage(d.logo, "logos", 400), cards: d.cards.map(card) };
    if (d.kind === "boards") return { ...d, rows: d.rows.map((r) => ({ ...r, legend: card(r.legend), cards: r.cards.map(card) })) };
    if (d.kind === "stat") return { ...d, cols: d.cols.map((c) => ({ ...c, icon: stage(c.icon, "logos", 400) })) };
    if (d.kind === "wall") return { ...d, logo: d.logo ? stage(d.logo, "logos", 400) : undefined, cards: d.cards.map((c) => stage(c, "wall", 320)) };
    if (d.kind === "hero") return { ...d, image: stage(d.image, "graphics", 1920) };
    if (d.kind === "augment") return { ...d, options: d.options.map((o) => ({ ...o, image: stage(o.image, "cards", 1000) })) };
    if (d.kind === "comments") return d;
    if (d.kind === "roster") return { ...d, rows: d.rows.map((r) => ({ ...r, portrait: stage(r.portrait, "thumbs", 400), cards: r.cards.map((c) => stage(c, "cards", 700)) })) };
    return { ...d, cards: d.cards?.map((c) => stage(c)), image: d.image ? stage(d.image, "graphics", 1080) : undefined };
  };
  // a mic envelope (40 ms windows) on the output clock, 0..1 against its own loud end
  const mouthFor = (feedName: string, fromMs: number, lenMs: number): number[] => {
    const feed = activity.feeds[feedName];
    if (!feed) throw new Error(`mouthFeed "${feedName}" missing from activity json`);
    const out: number[] = [];
    for (let t = fromMs; t < fromMs + lenMs; t += activity.windowMs) {
      let off = 0;
      let prog: number | undefined;
      for (const seg of segments) {
        const len = (seg.endSec - seg.startSec) * 1000;
        if (t < off + len) { prog = seg.startSec + (t - off) / 1000; break; }
        off += len;
      }
      const idx = prog === undefined ? -1 : Math.round(((prog - feed.offsetSec) * 1000) / activity.windowMs);
      out.push(idx >= 0 && idx < feed.envelope.length ? feed.envelope[idx] : 0);
    }
    const sorted = [...out].sort((a, b) => a - b);
    const top = sorted[Math.floor(sorted.length * 0.9)] || 1;
    return out.map((v) => Math.round(Math.min(1, v / top) * 100) / 100);
  };
  const inserts: CardInsert[] = [];
  for (const ins of cfg.inserts ?? []) {
    const atMs = ins.atEnd ? dur * 1000 : anchorMs(ins.atPhrase, ins.startSec);
    if (atMs === undefined) {
      console.warn(`insert (${ins.type} "${ins.atPhrase ?? ""}"): anchor not found — skipped`);
      continue;
    }
    const cards = cutsOnly
      ? []
      : (ins.cards ?? []).map((c) => stageImage(c, "cards", 1000));
    const durationMs = Math.min(ins.durationMs ?? INSERT_DEFAULT_MS[ins.type], (dur + tail) * 1000 - atMs);
    const rel = (phrase: string) => {
      const ms = anchorMs(phrase);
      if (ms === undefined) throw new Error(`insert ${ins.type}: phrase "${phrase}" not found in the captions`);
      return Math.max(0, Math.round(ms - atMs));
    };
    const out: CardInsert = { type: ins.type, cards, text: ins.text, bg: ins.bg, startMs: atMs, durationMs };
    if (ins.label) out.label = ins.label;
    if (ins.layout) out.layout = ins.layout;
    if (ins.landscape) out.landscape = ins.landscape;
    if (ins.cardPhrases) out.cardTimesMs = ins.cardPhrases.map((p, i) => (i === 0 && !p ? 0 : rel(p)));
    if (ins.flipAtPhrase) out.flipAtMs = rel(ins.flipAtPhrase);
    if (ins.panel) out.panel = stagePanel(ins.panel);
    if (ins.head) out.head = stage(ins.head, "thumbs", 700);
    if (ins.mouthFeed) out.mouth = mouthFor(ins.mouthFeed, atMs, durationMs);
    if (ins.image) out.image = stage(ins.image, "graphics", 1080);
    if (ins.tags) out.tags = ins.tags;
    if (ins.hueShift) { out.hueShift = ins.hueShift; if (ins.hueAtPhrase) out.hueAtMs = rel(ins.hueAtPhrase); }
    if (ins.speakerCrop) out.speakerCrop = ins.speakerCrop;
    if (ins.dropX !== undefined) out.dropX = ins.dropX;
    if (ins.dropY !== undefined) out.dropY = ins.dropY;
    if (ins.dropW !== undefined) out.dropW = ins.dropW;
    if (ins.hideCaptions) out.hideCaptions = true;
    if (ins.sheetW) out.sheetW = ins.sheetW;
    if (ins.strength !== undefined) out.strength = ins.strength;
    inserts.push(out);
    console.log(`insert ${ins.type} @${(atMs / 1000).toFixed(2)}s for ${(durationMs / 1000).toFixed(2)}s` +
      (out.cardTimesMs ? ` cards at +${out.cardTimesMs.join("/+")} ms` : "") + (out.flipAtMs !== undefined ? ` flip at +${out.flipAtMs} ms` : ""));
  }
  inserts.sort((a, b) => a.startMs - b.startMs);

  const thumb =
    cfg.thumb && !cutsOnly
      ? {
          text: cfg.thumb.text,
          headshotSrc: cfg.thumb.headshot ? stageImage(cfg.thumb.headshot, "thumbs", 900) : undefined,
          cardSrc: cfg.thumb.card ? stageImage(cfg.thumb.card, "cards", 1000) : undefined,
          style: cfg.thumb.style,
          kicker: cfg.thumb.kicker,
          topic: cfg.thumb.topic,
          accent: cfg.thumb.accent,
          logos: cfg.thumb.logos?.map((l) => stageImage(l, "logos", 400)),
          chitOnBack: cfg.thumb.chitOnBack ? stageImage(cfg.thumb.chitOnBack, "thumbs", 300) : undefined,
          faces: cfg.thumb.faces?.map((f) => stageImage(f, "thumbs", 900)),
          heroImage: cfg.thumb.heroImage ? stageImage(cfg.thumb.heroImage, "graphics", 1080) : undefined,
          longform: cfg.thumb.longform ? stageImage(cfg.thumb.longform, "graphics", 1080) : undefined,
          cards: cfg.thumb.cards?.map((c) => stageImage(c, "cards", 1000)),
          heroBare: cfg.thumb.heroBare ? stageImage(cfg.thumb.heroBare, "graphics", 1200) : undefined,
          noArrows: cfg.thumb.noArrows,
        }
      : cfg.thumb
        ? { text: cfg.thumb.text }
        : undefined;

  const stageAudio = (file: string): string => {
    mkdirSync(path.join(PUBLIC_SRC, "audio"), { recursive: true });
    const name = path.basename(file);
    const out = path.join(PUBLIC_SRC, "audio", name);
    // copyFileSync, not "cmd /c copy": cmd reads the forward slashes in a relative path as switches (WP72 06 sfx)
    if (!existsSync(out)) copyFileSync(file, out);
    return `shorts-src/audio/${name}`;
  };
  const music =
    cfg.music && !cutsOnly
      ? { src: stageAudio(cfg.music.file), volume: cfg.music.volume }
      : undefined;
  const sfx: SoundEffect[] = [];
  for (const s of cfg.sfx ?? []) {
    const atMs = anchorMs(s.atPhrase, s.startSec);
    if (atMs === undefined) {
      console.warn(`sfx "${s.file}": anchor not found — skipped`);
      continue;
    }
    if (!cutsOnly) sfx.push({ src: stageAudio(s.file), startMs: atMs, volume: s.volume });
  }

  // 6. props + render
  const props: PodcastShortProps = {
    audioSrc: `shorts-src/${mixName}`,
    feeds,
    cuts,
    captions,
    inserts,
    durationSec: dur + tail,
    speechSec: dur,
    captionY: cfg.captionY,
    captionWindowMs: cfg.captionWindowMs,
    logoSrc: cfg.logoSrc,
    fps: cfg.renderFps,
    captionBoost: (cfg.bigCaptions ?? []).flatMap(([a, b, scale]) => {
      const from = anchorMs(undefined, a);
      const to = anchorMs(undefined, b - 0.001);
      return from === undefined || to === undefined ? [] : [{ fromMs: from, toMs: to, scale }];
    }),
    thumb,
    music,
    sfx,
  };
  const propsPath = path.join(path.dirname(configPath), `${cfg.id}.props.json`);
  writeFileSync(propsPath, JSON.stringify(props, null, 2));
  console.log(`props ready (${captions.length} caption tokens, ${cuts.length} cuts, ${inserts.length} inserts)`);
  if (flag === "--skip-render" || cutsOnly) return;

  const { bundle } = await import("@remotion/bundler");
  const { renderMedia, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await bundle({
    entryPoint: path.join(process.cwd(), "src", "remotion", "index.ts"),
  });
  // bundle() copies ALL of public/ (12 GB by Oct 2026) into %TEMP% and never
  // removes it; a batch of renders filled C: to 0 bytes on 2026-10-15
  process.on("exit", () => rmSync(serveUrl, { recursive: true, force: true }));
  const inputProps = props as unknown as Record<string, unknown>;
  const composition = await selectComposition({ serveUrl, id: "PodcastShort", inputProps });
  const outPath = path.join(outDir, `${cfg.id}.mp4`);
  let lastLoggedPct = -1;
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    crf: 18,
    pixelFormat: "yuv420p",
    // same stability caps as build-short.ts (32-core machine: default 16 tabs
    // OOMed the compositor; encoder contention starved font delayRender)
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
