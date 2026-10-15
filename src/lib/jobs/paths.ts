// Scratch-space paths, split from loop.ts so light API routes (the media
// server) don't pull the whole pipeline graph into their bundles.

import { mkdirSync } from "fs";
import path from "path";

/** Per-job scratch space; JOBS_SCRATCH_DIR should point at a drive with room. */
export function scratchDir(jobId: string): string {
  const root = process.env.JOBS_SCRATCH_DIR
    ? path.resolve(process.env.JOBS_SCRATCH_DIR)
    : path.join(process.cwd(), "work", "jobs");
  const dir = path.join(root, jobId);
  mkdirSync(dir, { recursive: true });
  return dir;
}
