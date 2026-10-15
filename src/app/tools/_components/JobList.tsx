// History list for one job type (or everything on the hub). Static fetch on
// mount — the JobProgress card handles live polling for the job you just
// started.
"use client";

import { useEffect, useState } from "react";
import type { JobView } from "@/lib/jobs/types";
import { statusColor } from "./JobProgress";

export function JobList({
  type,
  mine = false,
  detailBase,
  limit = 10,
  refreshKey = 0,
}: {
  type?: string;
  mine?: boolean;
  /** Row link base, e.g. "/tools/audit" → "/tools/audit/{id}". */
  detailBase?: string;
  limit?: number;
  /** Bump to refetch (e.g. after a job settles). */
  refreshKey?: number;
}) {
  const [jobs, setJobs] = useState<JobView[] | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (type) params.set("type", type);
    if (mine) params.set("mine", "1");
    params.set("limit", String(limit));
    fetch(`/api/jobs?${params}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setJobs(d.jobs ?? []))
      .catch(() => setJobs([]));
  }, [type, mine, limit, refreshKey]);

  if (!jobs) return <div className="text-sm" style={{ color: "var(--muted)" }}>loading…</div>;
  if (jobs.length === 0) return <div className="text-sm" style={{ color: "var(--muted)" }}>nothing yet</div>;

  return (
    <ul className="divide-y" style={{ borderColor: "var(--border)" }}>
      {jobs.map((j) => {
        const when = new Date(j.createdAt).toLocaleString();
        const first = j.outputs.length > 0 ? `/api/jobs/${j.id}/output/0` : null;
        return (
          <li key={j.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
            <span className="font-bold uppercase tracking-widest" style={{ color: statusColor(j.status) }}>
              {j.status}
            </span>
            <span style={{ color: "var(--ink-2)" }}>{when}</span>
            <span style={{ color: "var(--muted)" }}>{j.createdBy}</span>
            {!type ? <span style={{ color: "var(--muted)" }}>{j.type}</span> : null}
            <span className="flex-1" />
            {j.status === "error" ? (
              <span className="max-w-xs truncate" style={{ color: "var(--bad)" }} title={j.error ?? ""}>
                {j.error}
              </span>
            ) : null}
            {detailBase && j.status === "done" ? (
              <a href={`${detailBase}/${j.id}`} className="underline" style={{ color: "var(--accent)" }}>
                report
              </a>
            ) : null}
            {first && j.status === "done" ? (
              <a href={first} className="underline" style={{ color: "var(--accent)" }}>
                download
              </a>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
