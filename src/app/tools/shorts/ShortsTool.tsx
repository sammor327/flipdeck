// Long-form → shorts. The heavy lifting (whisper, segment picking, ffmpeg,
// Remotion captions) runs on the TES machine; a 30-minute upload can take a
// while end to end, so expectations are set right on the page.
"use client";

import { useState } from "react";
import type { UploadRef } from "@/lib/jobs/types";
import { JobList } from "../_components/JobList";
import { JobProgress } from "../_components/JobProgress";
import { UploadDropzone } from "../_components/UploadDropzone";

export function ShortsTool() {
  const [upload, setUpload] = useState<UploadRef | null>(null);
  const [style, setStyle] = useState<"crop" | "blurpad">("crop");
  const [maxClips, setMaxClips] = useState(5);
  const [jobId, setJobId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const submit = async () => {
    setError(null);
    const res = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "shorts", payload: { upload, style, maxClips } }),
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
      <h1 className="text-xl font-extrabold tracking-wide">LONG-FORM → SHORTS</h1>
      <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
        Upload a long video. The TES machine transcribes it, picks the strongest self-contained
        moments, cuts them vertical, and burns in TES-style captions. Expect the job to take a good
        chunk of the video&rsquo;s own runtime — leave it queued and come back.
      </p>

      <div className="mt-5">
        {upload ? (
          <div className="rounded-lg border p-3 text-sm" style={{ borderColor: "var(--border)" }}>
            ready: <span className="font-semibold">{upload.filename}</span>{" "}
            <button type="button" className="ml-2 text-xs underline" style={{ color: "var(--muted)" }} onClick={() => setUpload(null)}>
              change
            </button>
          </div>
        ) : (
          <UploadDropzone onUploaded={setUpload} />
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2">
          <span style={{ color: "var(--muted)" }}>framing</span>
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value as "crop" | "blurpad")}
            className="rounded border bg-transparent px-2 py-1"
            style={{ borderColor: "var(--border)", background: "var(--surface)" }}
          >
            <option value="crop">center crop (talking head mid-frame)</option>
            <option value="blurpad">full frame over blur (gameplay, wide shots)</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <span style={{ color: "var(--muted)" }}>max clips</span>
          <select
            value={maxClips}
            onChange={(e) => setMaxClips(Number(e.target.value))}
            className="rounded border bg-transparent px-2 py-1"
            style={{ borderColor: "var(--border)", background: "var(--surface)" }}
          >
            {[3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>

      <button
        type="button"
        disabled={!upload || !!jobId}
        onClick={() => void submit()}
        className="mt-4 rounded-lg px-4 py-2 text-sm font-extrabold"
        style={{
          backgroundImage: "linear-gradient(120deg, #11b6fb, #1bef19)",
          color: "#071018",
          opacity: !upload || !!jobId ? 0.5 : 1,
        }}
      >
        MAKE THE SHORTS
      </button>
      {error ? (
        <div className="mt-2 text-sm" style={{ color: "var(--bad)" }}>
          {error}
        </div>
      ) : null}

      {jobId ? (
        <div className="mt-4">
          <JobProgress jobId={jobId} onSettled={() => setRefreshKey((k) => k + 1)} />
        </div>
      ) : null}

      <h2 className="mt-8 text-sm font-bold uppercase tracking-widest" style={{ color: "var(--muted)" }}>
        Past shorts runs
      </h2>
      <div className="mt-2">
        <JobList type="shorts" refreshKey={refreshKey} />
      </div>
    </main>
  );
}
