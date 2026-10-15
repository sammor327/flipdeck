// File store for the TES Tools platform. Two backends behind one interface:
//   • "r2"    — Cloudflare R2 via the S3 API. Friends upload straight to R2
//               with presigned multipart URLs and download outputs via
//               presigned GETs, so multi-GB files never ride the home
//               tunnel's upstream.
//   • "local" — files under STORAGE_DIR on this PC, uploads via one streaming
//               PUT to /api/upload/local. The dev/default mode; lets the whole
//               platform run before any R2 credentials exist.
// Selected by STORAGE_MODE ("local" default). Keys are always forward-slash
// relative paths (jobs/{id}/outputs/{file}, uploads/{id}/{file}).

export interface UploadTarget {
  key: string;
  mode: "r2-multipart" | "local-put";
  uploadId?: string; // r2 only
  /** Fixed slice size the client must use for every part except the last. */
  partSize: number;
  /** local mode: app-relative URL to PUT the whole file to. */
  putUrl?: string;
}

export interface UploadedPart {
  partNumber: number;
  etag: string;
}

/** Either a URL to redirect to (r2 presigned GET) or a local absolute path to stream. */
export type DownloadSource = { kind: "redirect"; url: string } | { kind: "file"; path: string };

export interface FileStore {
  createUploadTarget(filename: string, bytes: number): Promise<UploadTarget>;
  signPartUrl(key: string, uploadId: string, partNumber: number): Promise<string>;
  completeMultipart(key: string, uploadId: string, parts: UploadedPart[]): Promise<void>;
  abortMultipart(key: string, uploadId: string): Promise<void>;
  putFile(key: string, filePath: string, contentType: string): Promise<{ bytes: number }>;
  putText(key: string, text: string, contentType: string): Promise<{ bytes: number }>;
  getToFile(key: string, filePath: string): Promise<void>;
  getText(key: string): Promise<string>;
  downloadSource(key: string, filename: string): Promise<DownloadSource>;
  stat(key: string): Promise<{ bytes: number } | null>;
}

export function storageMode(): "r2" | "local" {
  return process.env.STORAGE_MODE === "r2" ? "r2" : "local";
}

/** Reject traversal and normalize to the forward-slash key space. */
export function sanitizeKey(key: string): string {
  const clean = key.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!clean || clean.split("/").some((part) => part === "" || part === "." || part === "..")) {
    throw new Error(`invalid store key: ${key}`);
  }
  return clean;
}

/** Filenames land inside store keys and Content-Disposition headers — keep them tame. */
export function safeFilename(name: string): string {
  const base = name.replace(/^.*[\\/]/, "").replace(/[^\w.\- ()\[\]]+/g, "_").trim();
  return base || "file";
}

let cached: FileStore | undefined;

export async function getStore(): Promise<FileStore> {
  if (cached) return cached;
  if (storageMode() === "r2") {
    const { createR2Store } = await import("./r2");
    cached = createR2Store();
  } else {
    const { createLocalStore } = await import("./local");
    cached = createLocalStore();
  }
  return cached;
}
