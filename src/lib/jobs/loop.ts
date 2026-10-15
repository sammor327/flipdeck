// The in-process job worker: a single-concurrency, self-scheduling loop
// (pattern from src/lib/worker/run.ts — the next poll is armed only after the
// current one settles, so slow jobs delay their successor instead of
// stacking). Started lazily from the tools API routes and hub page (Next's
// instrumentation hook can't be used: its edge-compile pass chokes on the
// pipeline graph's native modules) and guarded on globalThis against both
// dev hot-reloads and multiple entry points.

import { rmSync } from "fs";
import { scratchDir } from "./paths";
import { runPipeline } from "./pipelines";
import {
  completeJob,
  failJob,
  markRunning,
  pickNext,
  requeueOrphans,
  setProgress,
} from "./store";
import type { JobView } from "./types";

const g = globalThis as typeof globalThis & { __tesJobLoop?: boolean };

function pollMs(): number {
  return Math.max(1000, Number(process.env.JOB_POLL_MS || 3000));
}

async function runJob(job: JobView): Promise<void> {
  const scratch = scratchDir(job.id);
  const started = Date.now();
  // eslint-disable-next-line no-console
  console.log(`[jobs] ${job.id} (${job.type}) started for ${job.createdBy}`);
  try {
    await runPipeline(job, {
      jobId: job.id,
      scratch,
      progress: (msg: string) => setProgress(job.id, msg),
    });
    await completeJob(job.id);
    // eslint-disable-next-line no-console
    console.log(`[jobs] ${job.id} done in ${Math.round((Date.now() - started) / 1000)}s`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // eslint-disable-next-line no-console
    console.error(`[jobs] ${job.id} failed:`, message);
    await failJob(job.id, message).catch(() => {});
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

export function startJobLoop(): void {
  if (g.__tesJobLoop) return;
  g.__tesJobLoop = true;

  const boot = async () => {
    const requeued = await requeueOrphans();
    if (requeued > 0) {
      // eslint-disable-next-line no-console
      console.log(`[jobs] requeued ${requeued} job(s) orphaned by a previous process`);
    }
  };

  const loop = () => {
    (async () => {
      const job = await pickNext();
      if (job && (await markRunning(job.id))) await runJob(job);
    })()
      .catch((err) => {
        // eslint-disable-next-line no-console
        console.error("[jobs] loop error:", err);
      })
      .finally(() => {
        setTimeout(loop, pollMs()).unref();
      });
  };

  boot()
    .catch((err) => {
      // eslint-disable-next-line no-console
      console.error("[jobs] boot error:", err);
    })
    .finally(loop);
  // eslint-disable-next-line no-console
  console.log(`[jobs] worker loop started (poll ${pollMs()}ms)`);
}
