// Packaging prep: upload a video (whisper transcribes it on the TES machine)
// or paste a transcript, then Claude writes the TES packaging. The job takes
// minutes to tens of minutes; history below keeps old reports reachable.
"use client";

import { useState } from "react";
import type { UploadRef } from "@/lib/jobs/types";
import { JobList } from "../_components/JobList";
import { JobProgress } from "../_components/JobProgress";
import { UploadDropzone } from "../_components/UploadDropzone";

export function PackagingTool() {
  const [tab, setTab] = useState<"upload" | "transcript">("upload");
  const [upload, setUpload] = useState<UploadRef | null>(null);
  const [transcript, setTranscript] = useState("");
  const [notes, setNotes] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const canSubmit = tab === "upload" ? !!upload : transcript.trim().length >= 50;

  const submit = async () => {
    setError(null);
    const payload =
      tab === "upload"
        ? { source: { kind: "upload", upload }, notes }
        : { source: { kind: "transcript", text: transcript }, notes };
    const res = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "packaging", payload }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "failed to queue the job");
      return;
    }
    setJobId(data.id);
  };

  return (
    <main className="mx-auto max-w-3xl px-6 py-8">
      <h1 className="text-xl font-extrabold tracking-wide">YOUTUBE PACKAGING</h1>
      <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
        Titles, thumbnail concepts, description, tags, chapters, and a pinned comment — written the
        TES way from your video&rsquo;s transcript.
      </p>

      <div className="mt-5 flex gap-2 text-sm">
        {(["upload", "transcript"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className="rounded-full border px-3 py-1 font-semibold"
            style={{
              borderColor: "var(--border)",
              background: tab === t ? "var(--surface-2)" : "transparent",
              color: tab === t ? "var(--ink)" : "var(--muted)",
            }}
          >
            {t === "upload" ? "Upload a video" : "Paste a transcript"}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {tab === "upload" ? (
          upload ? (
            <div className="rounded-lg border p-3 text-sm" style={{ borderColor: "var(--border)" }}>
              ready: <span className="font-semibold">{upload.filename}</span>{" "}
              <button type="button" className="ml-2 text-xs underline" style={{ color: "var(--muted)" }} onClick={() => setUpload(null)}>
                change
              </button>
            </div>
          ) : (
            <UploadDropzone onUploaded={setUpload} />
          )
        ) : (
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            rows={10}
            placeholder="paste the transcript here (timestamps welcome but not required)…"
            className="w-full rounded-lg border bg-transparent p-3 text-sm"
            style={{ borderColor: "var(--border)" }}
          />
        )}
      </div>

      <input
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="optional notes (what the video is, anything to emphasize)…"
        className="mt-3 w-full rounded-lg border bg-transparent px-3 py-2 text-sm"
        style={{ borderColor: "var(--border)" }}
      />

      <button
        type="button"
        disabled={!canSubmit || !!jobId}
        onClick={() => void submit()}
        className="mt-4 rounded-lg px-4 py-2 text-sm font-extrabold"
        style={{
          backgroundImage: "linear-gradient(120deg, #11b6fb, #1bef19)",
          color: "#071018",
          opacity: !canSubmit || !!jobId ? 0.5 : 1,
        }}
      >
        PREP THE PACKAGING
      </button>
      {error ? (
        <div className="mt-2 text-sm" style={{ color: "var(--bad)" }}>
          {error}
        </div>
      ) : null}

      {jobId ? (
        <div className="mt-4">
          <JobProgress jobId={jobId} detailHref={`/tools/packaging/${jobId}`} onSettled={() => setRefreshKey((k) => k + 1)} />
        </div>
      ) : null}

      <h2 className="mt-8 text-sm font-bold uppercase tracking-widest" style={{ color: "var(--muted)" }}>
        Past packaging runs
      </h2>
      <div className="mt-2">
        <JobList type="packaging" detailBase="/tools/packaging" refreshKey={refreshKey} />
      </div>
    </main>
  );
}
