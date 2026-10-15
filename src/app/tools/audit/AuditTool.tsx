// Riftbound space audit: one button, an optional focus, a researched report
// 15–30 minutes later. All past audits stay listed for the whole crew.
"use client";

import { useState } from "react";
import { JobList } from "../_components/JobList";
import { JobProgress } from "../_components/JobProgress";

export function AuditTool() {
  const [focus, setFocus] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const submit = async () => {
    setError(null);
    const res = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "audit", payload: { focus } }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "failed to queue the audit");
      return;
    }
    setJobId(data.id);
  };

  return (
    <main className="mx-auto max-w-3xl px-6 py-8">
      <h1 className="text-xl font-extrabold tracking-wide">RIFTBOUND SPACE AUDIT</h1>
      <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
        A researched report on the Riftbound content space compared against TES: active channels,
        what&rsquo;s working, what changed since the last audit, and where the openings are. Takes
        15–30 minutes of research on the TES machine.
      </p>

      <textarea
        value={focus}
        onChange={(e) => setFocus(e.target.value)}
        rows={3}
        placeholder="optional focus (e.g. 'shorts strategy', 'tournament coverage', 'a specific channel')…"
        className="mt-5 w-full rounded-lg border bg-transparent p-3 text-sm"
        style={{ borderColor: "var(--border)" }}
      />

      <button
        type="button"
        disabled={!!jobId}
        onClick={() => void submit()}
        className="mt-3 rounded-lg px-4 py-2 text-sm font-extrabold"
        style={{
          backgroundImage: "linear-gradient(120deg, #11b6fb, #1bef19)",
          color: "#071018",
          opacity: jobId ? 0.5 : 1,
        }}
      >
        RUN THE AUDIT
      </button>
      {error ? (
        <div className="mt-2 text-sm" style={{ color: "var(--bad)" }}>
          {error}
        </div>
      ) : null}

      {jobId ? (
        <div className="mt-4">
          <JobProgress jobId={jobId} detailHref={`/tools/audit/${jobId}`} onSettled={() => setRefreshKey((k) => k + 1)} />
        </div>
      ) : null}

      <h2 className="mt-8 text-sm font-bold uppercase tracking-widest" style={{ color: "var(--muted)" }}>
        Past audits
      </h2>
      <div className="mt-2">
        <JobList type="audit" detailBase="/tools/audit" refreshKey={refreshKey} />
      </div>
    </main>
  );
}
