// Transcribe a (window of a) source video with word-level timestamps.
//
//   npx tsx scripts/shorts/transcribe.ts <video.mp4> [startSec] [endSec]
//
// Writes <video>-<start>-<end>.captions.json (word tokens, ms timestamps,
// offset to absolute video time) and a readable .txt with [mm:ss] line
// markers next to the source under transcripts/.
import { execFileSync } from "child_process";
import { mkdirSync, writeFileSync, rmSync } from "fs";
import path from "path";
import ffmpegPath from "ffmpeg-static";
import { transcribe, toCaptions } from "@remotion/install-whisper-cpp";

const WHISPER_DIR = path.join(process.cwd(), ".whisper");
const MODEL = (process.env.WHISPER_MODEL ?? "base.en") as "base.en" | "small.en" | "medium.en";

function fmt(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

async function main() {
  const [videoPath, startArg, endArg] = process.argv.slice(2);
  if (!videoPath) throw new Error("usage: transcribe.ts <video.mp4> [startSec] [endSec]");
  const startSec = startArg ? Number(startArg) : 0;
  const endSec = endArg ? Number(endArg) : undefined;

  const outDir = path.join(path.dirname(videoPath), "transcripts");
  mkdirSync(outDir, { recursive: true });
  const base = `${path.basename(videoPath, path.extname(videoPath))}-${startSec}-${endSec ?? "end"}`;
  // whisper.cpp's arg handling chokes on paths with spaces, so the temp WAV
  // goes under .whisper/ (repo path is space-free), not next to the video.
  const wavPath = path.join(WHISPER_DIR, `${base}.wav`);

  execFileSync(
    ffmpegPath as unknown as string,
    [
      "-y",
      "-ss", String(startSec),
      ...(endSec !== undefined ? ["-to", String(endSec)] : []),
      "-i", videoPath,
      "-ac", "1",
      "-ar", "16000",
      wavPath,
    ],
    { stdio: "inherit" }
  );

  const whisperOutput = await transcribe({
    inputPath: wavPath,
    whisperPath: WHISPER_DIR,
    whisperCppVersion: "1.5.5",
    model: MODEL,
    modelFolder: WHISPER_DIR,
    tokenLevelTimestamps: true,
    printOutput: true,
    // whisper.cpp defaults to 4 threads; WHISPER_THREADS=16 transcribes a
    // 70-minute episode in ~11 min instead of ~40
    additionalArgs: process.env.WHISPER_THREADS ? ["-t", process.env.WHISPER_THREADS] : undefined,
  });
  const { captions } = toCaptions({ whisperCppOutput: whisperOutput });
  rmSync(wavPath, { force: true });

  // Timestamps in the JSON stay window-relative; offsetSec records how to map
  // them back to absolute video time (absolute = startMs/1000 + offsetSec).
  const jsonPath = path.join(outDir, `${base}.captions.json`);
  writeFileSync(jsonPath, JSON.stringify({ videoPath, offsetSec: startSec, captions }, null, 2));

  // Readable transcript: one line per ~8s of speech, absolute-time markers.
  const lines: string[] = [];
  let line = "";
  let lineStart = -1;
  for (const c of captions) {
    if (lineStart < 0) lineStart = c.startMs;
    line += c.text;
    if (c.startMs - lineStart > 8000) {
      lines.push(`[${fmt(lineStart + startSec * 1000)}] ${line.trim()}`);
      line = "";
      lineStart = -1;
    }
  }
  if (line.trim()) lines.push(`[${fmt((lineStart < 0 ? 0 : lineStart) + startSec * 1000)}] ${line.trim()}`);
  const txtPath = path.join(outDir, `${base}.txt`);
  writeFileSync(txtPath, lines.join("\n"));

  console.log(`wrote ${jsonPath}`);
  console.log(`wrote ${txtPath}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
