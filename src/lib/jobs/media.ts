// ffmpeg/ffprobe helpers for the job pipelines, using the same vendored
// binaries as scripts/shorts/* (ffmpeg-static / ffprobe-static — nothing on
// PATH). All invocations are synchronous child processes; the job loop runs
// one job at a time so there is nothing to parallelise against.

import { execFileSync } from "child_process";
import ffmpegPathImport from "ffmpeg-static";
import ffprobeStatic from "ffprobe-static";

const ffmpegPath = ffmpegPathImport as unknown as string;
const ffprobePath = ffprobeStatic.path;

function ffmpeg(args: string[]): void {
  execFileSync(ffmpegPath, ["-y", "-hide_banner", "-loglevel", "error", ...args], {
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/** Mono 16 kHz WAV, the input whisper.cpp expects. */
export function extractWav(inputPath: string, wavPath: string): void {
  ffmpeg(["-i", inputPath, "-vn", "-ac", "1", "-ar", "16000", wavPath]);
}

export function probeDurationSec(inputPath: string): number {
  const out = execFileSync(
    ffprobePath,
    ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", inputPath],
    { encoding: "utf8" }
  );
  const dur = Number(out.trim());
  if (!Number.isFinite(dur) || dur <= 0) throw new Error(`could not probe duration of ${inputPath}`);
  return dur;
}

export type VerticalStyle = "crop" | "blurpad";

/**
 * Cut [startSec, endSec) out of a landscape source and deliver it as a
 * 1080×1920 vertical in one encode pass. `-ss` before `-i` is frame-accurate
 * when re-encoding (decode starts at the prior keyframe and drops up to the
 * seek point), which these always do.
 *
 * crop     — center-crop to 9:16 (subject must sit near center frame)
 * blurpad  — full frame letterboxed over a blurred, zoomed copy of itself
 */
export function cutVerticalClip(
  inputPath: string,
  startSec: number,
  endSec: number,
  outPath: string,
  style: VerticalStyle
): void {
  const duration = endSec - startSec;
  const filter =
    style === "crop"
      ? "crop=ih*9/16:ih,scale=1080:1920"
      : "split[a][b];[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=24:4[bg];[b]scale=1080:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2";
  ffmpeg([
    "-ss", String(startSec),
    "-t", String(duration),
    "-i", inputPath,
    "-filter_complex", `[0:v]${filter}[v]`,
    "-map", "[v]",
    "-map", "0:a:0?",
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-crf", "19",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac",
    "-b:a", "192k",
    "-movflags", "+faststart",
    outPath,
  ]);
}
