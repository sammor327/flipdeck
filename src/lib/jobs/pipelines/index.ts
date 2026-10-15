// Pipeline registry. Each pipeline module is dynamically imported so the
// server boots without touching Remotion, ffmpeg, whisper, or the AWS SDK —
// those load the first time a job of that type actually runs.

import type { JobType, JobView } from "../types";

export interface PipelineCtx {
  jobId: string;
  /** Per-job scratch directory; deleted by the loop when the job settles. */
  scratch: string;
  progress(msg: string): Promise<void>;
}

export type Pipeline = (job: JobView, ctx: PipelineCtx) => Promise<void>;

const LOADERS: Record<JobType, () => Promise<{ run: Pipeline }>> = {
  movers_video: () => import("./moversVideo"),
  compile_walls: () => import("./compileWalls"),
  packaging: () => import("./packaging"),
  audit: () => import("./audit"),
  shorts: () => import("./shorts"),
};

export async function runPipeline(job: JobView, ctx: PipelineCtx): Promise<void> {
  const loader = LOADERS[job.type];
  if (!loader) throw new Error(`no pipeline for job type "${job.type}"`);
  const { run } = await loader();
  await run(job, ctx);
}
