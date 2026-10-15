// Long-form → shorts: download the upload, whisper-transcribe it, have Claude
// pick self-contained segments, then per segment ffmpeg-cut a 9:16 clip and
// render the ClipShort composition (TES captions + hook card) over it. Clips
// ship individually and as one zip with a titles.txt.
//
// The cut clips are served to Remotion's headless Chrome over
// http://localhost:{PORT}/api/jobs/{id}/media/… — same process, same server —
// so props change per clip but the webpack bundle is reused across all of them.

import { mkdirSync, writeFileSync } from "fs";
import path from "path";
import type { Caption } from "@remotion/captions";
import { bundleFresh, enqueueRender } from "@/lib/remotion-render";
import type { ClipShortProps } from "@/remotion/shorts/clip-props";
import { getStore, safeFilename } from "../../store";
import { runClaudeJson } from "../claude";
import { cutVerticalClip, probeDurationSec } from "../media";
import { buildShortsPrompt } from "../prompts";
import { setAiResult } from "../store";
import { ShortsPayloadSchema, ShortsSegmentsSchema } from "../types";
import { fmtMs, transcribeMedia } from "../transcribe";
import type { Pipeline } from "./index";
import { saveFileOutput, saveTextOutput, slugify, zipFiles } from "./util";

/** Tokens overlapping [fromMs, toMs), re-based to the clip's own timeline. */
export function sliceCaptions(captions: Caption[], fromMs: number, toMs: number): Caption[] {
  return captions
    .filter((c) => c.startMs < toMs && c.endMs > fromMs)
    .map((c) => ({
      ...c,
      startMs: Math.max(0, c.startMs - fromMs),
      endMs: Math.min(toMs - fromMs, c.endMs - fromMs),
      timestampMs: c.timestampMs == null ? null : Math.max(0, c.timestampMs - fromMs),
    }));
}

export const run: Pipeline = async (job, ctx) => {
  const payload = ShortsPayloadSchema.parse(job.payload);
  const store = await getStore();

  const inputPath = path.join(ctx.scratch, safeFilename(payload.upload.filename));
  await ctx.progress(`downloading ${payload.upload.filename}`);
  await store.getToFile(payload.upload.key, inputPath);

  const durationSec = probeDurationSec(inputPath);
  // Hour-plus inputs fall back to the faster model; accuracy loss is tolerable
  // because the words only drive segment picking and captions, not editing.
  const model = durationSec > 40 * 60 ? "base.en" : payload.whisperModel;
  await ctx.progress(`transcribing ${Math.round(durationSec / 60)} min of video with whisper ${model}`);
  const { captions, text } = await transcribeMedia(inputPath, ctx.jobId, model);
  if (captions.length === 0) throw new Error("no speech found in the video");
  await saveTextOutput(job.id, "transcript.txt", "Transcript (.txt)", text);

  await ctx.progress("Claude is picking segments");
  const picked = await runClaudeJson(
    ShortsSegmentsSchema,
    buildShortsPrompt(text, payload.maxClips, durationSec),
    { timeoutMs: 10 * 60 * 1000 }
  );

  // Clamp to the real runtime and drop anything that collapses below 15s.
  const segments = picked.segments
    .map((s) => ({ ...s, endSec: Math.min(s.endSec, Math.floor(durationSec)) }))
    .filter((s) => s.endSec - s.startSec >= 15)
    .slice(0, payload.maxClips);
  if (segments.length === 0) throw new Error("no usable segments came back for this video");
  await setAiResult(job.id, { segments });

  const mediaDir = path.join(ctx.scratch, "media");
  mkdirSync(mediaDir, { recursive: true });
  const port = process.env.PORT || "3000";
  const clipFiles: string[] = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const n = `${i + 1}/${segments.length}`;
    await ctx.progress(`clip ${n}: cutting ${fmtMs(seg.startSec * 1000)}–${fmtMs(seg.endSec * 1000)}`);
    const cutName = `cut-${i + 1}.mp4`;
    cutVerticalClip(inputPath, seg.startSec, seg.endSec, path.join(mediaDir, cutName), payload.style);

    await ctx.progress(`clip ${n}: rendering captions`);
    const props: ClipShortProps = {
      src: `http://localhost:${port}/api/jobs/${job.id}/media/${cutName}`,
      durationSec: seg.endSec - seg.startSec,
      captions: sliceCaptions(captions, seg.startSec * 1000, seg.endSec * 1000),
      hook: seg.hook,
    };
    const outPath = path.join(ctx.scratch, `short-${i + 1}-${slugify(seg.title)}.mp4`);
    const inputProps = props as unknown as Record<string, unknown>;
    await enqueueRender(async () => {
      const serveUrl = await bundleFresh();
      const { renderMedia, selectComposition } = await import("@remotion/renderer");
      const composition = await selectComposition({ serveUrl, id: "ClipShort", inputProps });
      await renderMedia({
        composition,
        serveUrl,
        codec: "h264",
        crf: 19,
        pixelFormat: "yuv420p",
        outputLocation: outPath,
        inputProps,
      });
    });
    clipFiles.push(outPath);
    await saveFileOutput(job.id, outPath, path.basename(outPath), `Short ${i + 1}: ${seg.title}`, "video/mp4");
  }

  await ctx.progress("zipping the set");
  const titles = segments
    .map(
      (s, i) =>
        `${i + 1}. ${s.title}\n   hook: ${s.hook}\n   source: ${fmtMs(s.startSec * 1000)}–${fmtMs(s.endSec * 1000)}`
    )
    .join("\n\n");
  const titlesPath = path.join(ctx.scratch, "titles.txt");
  writeFileSync(titlesPath, titles);
  const zipPath = path.join(ctx.scratch, "shorts.zip");
  await zipFiles([...clipFiles, titlesPath], zipPath);
  await saveFileOutput(job.id, zipPath, "shorts.zip", `All shorts + titles (${clipFiles.length} clips, .zip)`, "application/zip");
};
