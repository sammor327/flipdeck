// Live job card: polls /api/jobs/[id] every 3s until the job settles, then
// shows download links for every output. Used by every tool page that queues
// work.
"use client";

import { useEffect, useState } from "react";
import type { JobView } from "@/lib/jobs/types";

const POLL_MS = 3000;

export function statusColor(status: string): string {
  if (status === "done") return "var(--good)";
  if (status === "error") return "var(--bad)";
  return "var(--warn)";
}

export function JobProgress({
  jobId,
  detailHref,
  onSettled,
}: {
  jobId: string;
  /** Optional "open report" link shown once the job is done. */
  detailHref?: string;
  onSettled?: (job: JobView) => void;
}) {
  const [job, setJob] = useState<JobView | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const res = await fetch(`/api/jobs/${jobId}`, { cache: "no-store" });
        if (!res.ok) throw new Error(`status ${res.status}`);
        const next = (await res.json()) as JobView;
        if (stop) return;
        setJob(next);
        setFetchError(null);
        if (next.status === "done" || next.status === "error") {
          onSettled?.(next);
          return;
        }
      } catch (err) {
        if (!stop) setFetchError((err as Error).message);
      }
      timer = setTimeout(poll, POLL_MS);
    };
    poll();
    return () => {
      stop = true;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId]);

  if (!job) {
    return (
      <div className="rounded-lg border p-3 text-sm" style={{ borderColor: "var(--border)", color: "var(--muted)" }}>
        {fetchError ? `couldn't reach the job: ${fetchError}` : "loading job…"}
      </div>
    );
  }

  const running = job.status === "queued" || job.status === "running";
  return (
    <div className="rounded-lg border p-3" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
      <div className="flex items-center gap-2 text-sm">
        {running ? (
          <span
            className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-t-transparent"
            style={{ borderColor: "var(--warn)", borderTopColor: "transparent" }}
          />
        ) : null}
        <span className="font-bold uppercase tracking-widest" style={{ color: statusColor(job.status) }}>
          {job.status}
        </span>
        <span style={{ color: "var(--muted)" }}>{job.progress ?? ""}</span>
      </div>
      {job.error ? (
        <div className="mt-2 text-sm" style={{ color: "var(--bad)" }}>
          {job.error}
        </div>
      ) : null}
      {job.outputs.length > 0 ? (
        <ul className="mt-2 space-y-1 text-sm">
          {job.outputs.map((o, i) => (
            <li key={o.key}>
              <a
                href={`/api/jobs/${job.id}/output/${i}`}
                className="underline"
                style={{ color: "var(--accent)" }}
              >
                {o.label}
              </a>{" "}
              <span style={{ color: "var(--muted)" }}>({(o.bytes / 1024 / 1024).toFixed(1)} MB)</span>
            </li>
          ))}
        </ul>
      ) : null}
      {job.status === "done" && detailHref ? (
        <div className="mt-2 text-sm">
          <a href={detailHref} className="font-semibold underline" style={{ color: "var(--accent)" }}>
            Open the report →
          </a>
        </div>
      ) : null}
    </div>
  );
}
