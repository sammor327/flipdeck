// Prisma-backed CRUD for ToolJob. Single writer (the in-process job loop) plus
// API readers, so read-modify-write on the JSON columns is safe; the one
// transition that must be atomic (queued → running) uses updateMany's status
// guard the same way worker/tick.ts claims cooldowns.

import { prisma } from "../db";
import { fromJson, toJson } from "../json";
import {
  JOB_TYPES,
  PAYLOAD_SCHEMAS,
  type JobOutput,
  type JobStatus,
  type JobType,
  type JobView,
} from "./types";

type ToolJobRow = Awaited<ReturnType<typeof prisma.toolJob.create>>;

export function toJobView(row: ToolJobRow): JobView {
  return {
    id: row.id,
    type: row.type as JobType,
    status: row.status as JobStatus,
    payload: fromJson<unknown>(row.payload, {}),
    aiResult: row.aiResult == null ? null : fromJson<unknown>(row.aiResult, null),
    outputs: fromJson<JobOutput[]>(row.outputs, []),
    progress: row.progress,
    error: row.error,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function createJob(type: string, payload: unknown, createdBy: string): Promise<JobView> {
  if (!(JOB_TYPES as readonly string[]).includes(type)) throw new Error(`unknown job type: ${type}`);
  const parsed = PAYLOAD_SCHEMAS[type as JobType].parse(payload ?? {});
  const row = await prisma.toolJob.create({
    data: { type, payload: toJson(parsed), createdBy },
  });
  return toJobView(row);
}

export async function getJob(id: string): Promise<JobView | null> {
  const row = await prisma.toolJob.findUnique({ where: { id } });
  return row ? toJobView(row) : null;
}

export async function listJobs(opts: {
  type?: JobType;
  createdBy?: string;
  limit?: number;
}): Promise<JobView[]> {
  const rows = await prisma.toolJob.findMany({
    where: {
      ...(opts.type ? { type: opts.type } : {}),
      ...(opts.createdBy ? { createdBy: opts.createdBy } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: Math.min(opts.limit ?? 20, 100),
  });
  return rows.map(toJobView);
}

/** Oldest queued job, if any. */
export async function pickNext(): Promise<JobView | null> {
  const row = await prisma.toolJob.findFirst({
    where: { status: "queued" },
    orderBy: { createdAt: "asc" },
  });
  return row ? toJobView(row) : null;
}

/** Atomic queued → running claim; false means someone else got there first. */
export async function markRunning(id: string): Promise<boolean> {
  const res = await prisma.toolJob.updateMany({
    where: { id, status: "queued" },
    data: { status: "running", progress: "starting", error: null },
  });
  return res.count === 1;
}

export async function setProgress(id: string, progress: string): Promise<void> {
  await prisma.toolJob.update({ where: { id }, data: { progress } });
}

export async function setAiResult(id: string, aiResult: unknown): Promise<void> {
  await prisma.toolJob.update({ where: { id }, data: { aiResult: toJson(aiResult) } });
}

/** Merge new payload fields (e.g. a derived transcript key) into the stored payload. */
export async function mergePayload(id: string, patch: Record<string, unknown>): Promise<void> {
  const row = await prisma.toolJob.findUniqueOrThrow({ where: { id } });
  const payload = { ...fromJson<Record<string, unknown>>(row.payload, {}), ...patch };
  await prisma.toolJob.update({ where: { id }, data: { payload: toJson(payload) } });
}

export async function addOutput(id: string, output: JobOutput): Promise<void> {
  const row = await prisma.toolJob.findUniqueOrThrow({ where: { id } });
  const outputs = [...fromJson<JobOutput[]>(row.outputs, []), output];
  await prisma.toolJob.update({ where: { id }, data: { outputs: toJson(outputs) } });
}

export async function completeJob(id: string): Promise<void> {
  await prisma.toolJob.update({
    where: { id },
    data: { status: "done", progress: "done", error: null },
  });
}

export async function failJob(id: string, error: string): Promise<void> {
  await prisma.toolJob.update({
    where: { id },
    data: { status: "error", error: error.slice(0, 4000) },
  });
}

/**
 * Jobs stuck in "running" belong to a previous process (single-worker design),
 * so on boot they go back to the queue and re-run their pipeline from scratch.
 */
export async function requeueOrphans(): Promise<number> {
  const res = await prisma.toolJob.updateMany({
    where: { status: "running" },
    data: { status: "queued", progress: "requeued after restart" },
  });
  return res.count;
}
