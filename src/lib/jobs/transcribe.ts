// Whisper transcription for job pipelines — the same whisper.cpp install and
// invocation as scripts/shorts/transcribe.ts, wrapped as a library function.
// The temp WAV goes under .whisper/ because whisper.cpp's arg handling chokes
// on paths with spaces and the repo path is known space-free, while
// JOBS_SCRATCH_DIR might not be.

import { existsSync, rmSync } from "fs";
import path from "path";
import type { Caption } from "@remotion/captions";
import { extractWav } from "./media";

const WHISPER_DIR = path.join(process.cwd(), ".whisper");

export type WhisperModel = "base.en" | "small.en";

export interface TranscriptResult {
  /** Word-level tokens, ms timestamps relative to the media start. */
  captions: Caption[];
  /** Readable transcript, one line per ~8s of speech with [mm:ss] markers. */
  text: string;
}

function assertWhisperInstalled(model: WhisperModel): void {
  if (!existsSync(path.join(WHISPER_DIR, `ggml-${model}.bin`))) {
    throw new Error(
      `whisper model ${model} not installed — run: npx tsx scripts/shorts/setup-whisper.ts (WHISPER_MODEL=${model})`
    );
  }
}

export function fmtMs(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** One line per ~8s of speech, absolute-time markers — the shape the TES prompts expect. */
export function captionsToMarkedText(captions: Caption[]): string {
  const lines: string[] = [];
  let line = "";
  let lineStart = -1;
  for (const c of captions) {
    if (lineStart < 0) lineStart = c.startMs;
    line += c.text;
    if (c.startMs - lineStart > 8000) {
      lines.push(`[${fmtMs(lineStart)}] ${line.trim()}`);
      line = "";
      lineStart = -1;
    }
  }
  if (line.trim()) lines.push(`[${fmtMs(lineStart < 0 ? 0 : lineStart)}] ${line.trim()}`);
  return lines.join("\n");
}

export async function transcribeMedia(
  inputPath: string,
  jobId: string,
  model: WhisperModel
): Promise<TranscriptResult> {
  assertWhisperInstalled(model);
  const wavPath = path.join(WHISPER_DIR, `job-${jobId}.wav`);
  extractWav(inputPath, wavPath);
  try {
    const { transcribe, toCaptions } = await import("@remotion/install-whisper-cpp");
    const whisperOutput = await transcribe({
      inputPath: wavPath,
      whisperPath: WHISPER_DIR,
      whisperCppVersion: "1.5.5",
      model,
      modelFolder: WHISPER_DIR,
      tokenLevelTimestamps: true,
    });
    const { captions } = toCaptions({ whisperCppOutput: whisperOutput });
    return { captions, text: captionsToMarkedText(captions) };
  } finally {
    rmSync(wavPath, { force: true });
  }
}
