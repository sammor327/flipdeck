// YouTube packaging prep: uploaded video (or pasted transcript) → whisper
// transcript → headless Claude with the tes-video-packaging skill → a report
// the friend can copy from. The transcript itself ships as an output too — it
// is useful on its own and makes reruns cheap to sanity-check.

import path from "path";
import { getStore } from "../../store";
import { runClaudeJson } from "../claude";
import { buildPackagingPrompt } from "../prompts";
import { setAiResult } from "../store";
import { PackagingPayloadSchema, PackagingResultSchema, type PackagingResult } from "../types";
import { transcribeMedia } from "../transcribe";
import type { Pipeline } from "./index";
import { saveTextOutput } from "./util";
import { safeFilename } from "../../store";

export function packagingMarkdown(r: PackagingResult): string {
  return [
    "# TES packaging prep",
    "",
    "## Titles (best first)",
    ...r.titles.map((t, i) => `${i + 1}. ${t}`),
    "",
    "## Thumbnail concepts",
    ...r.thumbnails.map(
      (t) => `- ${t.concept}${t.overlayText ? `\n  - overlay text: "${t.overlayText}"` : ""}`
    ),
    "",
    "## Description",
    "",
    r.description,
    "",
    "## Tags",
    "",
    r.tags.join(", "),
    "",
    "## Chapters",
    ...r.chapters.map((c) => `${c.time} ${c.label}`),
    "",
    "## Pinned comment",
    "",
    r.pinnedComment,
    "",
  ].join("\n");
}

export const run: Pipeline = async (job, ctx) => {
  const payload = PackagingPayloadSchema.parse(job.payload);

  let transcript: string;
  if (payload.source.kind === "upload") {
    const store = await getStore();
    const upload = payload.source.upload;
    const inputPath = path.join(ctx.scratch, safeFilename(upload.filename));
    await ctx.progress(`downloading ${upload.filename}`);
    await store.getToFile(upload.key, inputPath);
    await ctx.progress(`transcribing with whisper ${payload.whisperModel} (roughly real-time)`);
    const result = await transcribeMedia(inputPath, ctx.jobId, payload.whisperModel);
    if (result.captions.length === 0) throw new Error("no speech found in the video");
    transcript = result.text;
    await saveTextOutput(job.id, "transcript.txt", "Transcript (.txt)", transcript);
  } else {
    transcript = payload.source.text;
  }

  await ctx.progress("Claude is writing the packaging (several minutes)");
  const result = await runClaudeJson(
    PackagingResultSchema,
    buildPackagingPrompt(transcript, payload.notes),
    { allowedTools: ["Skill", "Read", "Glob", "Grep"], timeoutMs: 20 * 60 * 1000 }
  );
  await setAiResult(job.id, result);

  await ctx.progress("writing report");
  await saveTextOutput(job.id, "packaging.md", "Packaging report (.md)", packagingMarkdown(result), "text/markdown; charset=utf-8");
};
