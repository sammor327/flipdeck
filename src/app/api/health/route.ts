// Liveness + job-loop kicker. Hitting this (or any jobs route, or the hub
// page) starts the in-process worker loop; the runbook curls it right after
// `next start` so queued jobs resume without waiting for a visitor.

import { NextResponse } from "next/server";
import { startJobLoop } from "@/lib/jobs/loop";
import { storageMode } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  startJobLoop();
  return NextResponse.json({ ok: true, storage: storageMode() });
}
