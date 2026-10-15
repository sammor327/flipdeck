// Single-job status, polled by the UI every few seconds while a job runs.

import { NextResponse } from "next/server";
import { getJob } from "@/lib/jobs/store";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const job = await getJob(params.id);
  if (!job) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(job);
}
