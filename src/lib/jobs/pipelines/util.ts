// Small shared helpers for pipelines: registering outputs in one motion and
// zipping deliverables (7zip-min, the same vendored 7z the riftbound sync
// uses for price archives).

import { getStore } from "../../store";
import { addOutput } from "../store";

export async function saveFileOutput(
  jobId: string,
  filePath: string,
  filename: string,
  label: string,
  contentType: string
): Promise<void> {
  const store = await getStore();
  const key = `jobs/${jobId}/outputs/${filename}`;
  const { bytes } = await store.putFile(key, filePath, contentType);
  await addOutput(jobId, { key, label, bytes, contentType });
}

export async function saveTextOutput(
  jobId: string,
  filename: string,
  label: string,
  text: string,
  contentType = "text/plain; charset=utf-8"
): Promise<void> {
  const store = await getStore();
  const key = `jobs/${jobId}/outputs/${filename}`;
  const { bytes } = await store.putText(key, text, contentType);
  await addOutput(jobId, { key, label, bytes, contentType });
}

/** Zip specific files (stored flat) into zipPath. */
export async function zipFiles(files: string[], zipPath: string): Promise<void> {
  const { cmd } = await import("7zip-min");
  await new Promise<void>((resolve, reject) => {
    cmd(["a", "-tzip", zipPath, ...files], (err) => (err ? reject(err) : resolve()));
  });
}

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "clip"
  );
}
