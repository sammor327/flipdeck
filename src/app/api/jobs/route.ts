// Job queue API: create a job, list jobs. Cloudflare Access gates the public
// hostname; identity is the Access email header (or "local" at the desk).

import { NextResponse } from "next/server";
import { z } from "zod";
import { startJobLoop } from "@/lib/jobs/loop";
import { createJob, listJobs } from "@/lib/jobs/store";
import { JOB_TYPES, type JobType } from "@/lib/jobs/types";
import { requesterEmail } from "@/lib/toolsAuth";

export const dynamic = "force-dynamic";

// The worker loop rides on the routes that feed it (no instrumentation hook —
// see loop.ts). Idempotent per process.
startJobLoop();

const CreateSchema = z.object({
  type: z.enum(JOB_TYPES),
  payload: z.unknown().optional(),
});

export async function POST(request: Request) {
  const parsed = CreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  try {
    const job = await createJob(parsed.data.type, parsed.data.payload ?? {}, requesterEmail(request));
    return NextResponse.json(job, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const type = url.searchParams.get("type") ?? undefined;
  if (type && !(JOB_TYPES as readonly string[]).includes(type)) {
    return NextResponse.json({ error: "unknown type" }, { status: 400 });
  }
  const mine = url.searchParams.get("mine") === "1";
  const limit = Number(url.searchParams.get("limit")) || 20;
  const jobs = await listJobs({
    type: type as JobType | undefined,
    createdBy: mine ? requesterEmail(request) : undefined,
    limit,
  });
  return NextResponse.json({ jobs });
}
