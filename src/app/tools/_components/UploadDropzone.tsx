// Upload widget for big video files. R2 mode: slices the file into the fixed
// part size the server hands back and PUTs each part straight to R2 with a
// per-part presigned URL (the bytes never transit the tunnel). Local mode: one
// streaming PUT to the app. XHR instead of fetch for real upload progress.
"use client";

import { useRef, useState } from "react";
import type { UploadRef } from "@/lib/jobs/types";

interface Target {
  key: string;
  mode: "r2-multipart" | "local-put";
  uploadId?: string;
  partSize: number;
  putUrl?: string;
}

function xhrPut(url: string, body: Blob, onProgress: (sent: number) => void): Promise<XMLHttpRequest> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300 ? resolve(xhr) : reject(new Error(`upload failed (${xhr.status})`));
    xhr.onerror = () => reject(new Error("network error during upload"));
    xhr.send(body);
  });
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `request failed (${res.status})`);
  return data as T;
}

export function UploadDropzone({
  accept = "video/*",
  onUploaded,
  disabled = false,
}: {
  accept?: string;
  onUploaded: (upload: UploadRef) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [label, setLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setBusy(true);
    setError(null);
    setProgress(0);
    setLabel(`${file.name} (${(file.size / 1024 / 1024).toFixed(0)} MB)`);
    let target: Target | null = null;
    try {
      target = await postJson<Target>("/api/upload/begin", { filename: file.name, bytes: file.size });

      if (target.mode === "local-put") {
        await xhrPut(target.putUrl!, file, (sent) => setProgress(sent / file.size));
      } else {
        const partCount = Math.max(1, Math.ceil(file.size / target.partSize));
        const parts: { partNumber: number; etag: string }[] = [];
        let uploadedBase = 0;
        for (let p = 0; p < partCount; p++) {
          const blob = file.slice(p * target.partSize, Math.min((p + 1) * target.partSize, file.size));
          const { url } = await postJson<{ url: string }>("/api/upload/sign-part", {
            key: target.key,
            uploadId: target.uploadId,
            partNumber: p + 1,
          });
          const base = uploadedBase;
          const xhr = await xhrPut(url, blob, (sent) => setProgress((base + sent) / file.size));
          uploadedBase += blob.size;
          const etag = xhr.getResponseHeader("ETag");
          if (!etag) throw new Error("R2 did not return an ETag — check the bucket's CORS ExposeHeaders");
          parts.push({ partNumber: p + 1, etag });
        }
        await postJson("/api/upload/complete", { key: target.key, uploadId: target.uploadId, parts });
      }
      setProgress(1);
      onUploaded({ key: target.key, filename: file.name, bytes: file.size });
    } catch (err) {
      setError((err as Error).message);
      if (target?.mode === "r2-multipart") {
        void postJson("/api/upload/abort", { key: target.key, uploadId: target.uploadId }).catch(() => {});
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div
        className="cursor-pointer rounded-lg border-2 border-dashed p-6 text-center text-sm"
        style={{ borderColor: "var(--border)", color: "var(--ink-2)", opacity: disabled || busy ? 0.6 : 1 }}
        onClick={() => !disabled && !busy && inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files?.[0];
          if (file && !disabled && !busy) void upload(file);
        }}
      >
        {busy ? (
          <>
            <div>{label}</div>
            <div className="mx-auto mt-2 h-2 w-64 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}>
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.round(progress * 100)}%`,
                  backgroundImage: "linear-gradient(90deg, #11b6fb, #1bef19)",
                }}
              />
            </div>
            <div className="mt-1" style={{ color: "var(--muted)" }}>
              uploading… {Math.round(progress * 100)}%
            </div>
          </>
        ) : (
          <>drop a video here, or click to pick one</>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
          e.target.value = "";
        }}
      />
      {error ? (
        <div className="mt-2 text-sm" style={{ color: "var(--bad)" }}>
          {error}
        </div>
      ) : null}
    </div>
  );
}
