// Local-disk store backend. Files live under STORAGE_DIR (default work/store
// in the repo, gitignored). Uploads arrive as one streaming PUT to
// /api/upload/local; downloads stream back through the app. Multipart methods
// exist only to satisfy the interface — local mode never issues them.

import { createReadStream, createWriteStream, mkdirSync, statSync } from "fs";
import { readFile, writeFile, copyFile } from "fs/promises";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import type { FileStore, UploadTarget } from "./index";
import { sanitizeKey, safeFilename } from "./index";

export function localStoreRoot(): string {
  return process.env.STORAGE_DIR
    ? path.resolve(process.env.STORAGE_DIR)
    : path.join(process.cwd(), "work", "store");
}

export function localPathForKey(key: string): string {
  return path.join(localStoreRoot(), ...sanitizeKey(key).split("/"));
}

/** Streams a request body into the store; used by the /api/upload/local route. */
export async function writeLocalStream(key: string, body: ReadableStream<Uint8Array>): Promise<{ bytes: number }> {
  const dest = localPathForKey(key);
  mkdirSync(path.dirname(dest), { recursive: true });
  await pipeline(Readable.fromWeb(body as never), createWriteStream(dest));
  return { bytes: statSync(dest).size };
}

export function createLocalStore(): FileStore {
  const ensureDir = (dest: string) => mkdirSync(path.dirname(dest), { recursive: true });

  return {
    async createUploadTarget(filename: string, _bytes: number): Promise<UploadTarget> {
      const key = `uploads/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}/${safeFilename(filename)}`;
      return {
        key,
        mode: "local-put",
        partSize: Number.MAX_SAFE_INTEGER, // single PUT, no slicing
        putUrl: `/api/upload/local?key=${encodeURIComponent(key)}`,
      };
    },

    async signPartUrl(): Promise<string> {
      throw new Error("local store does not use multipart uploads");
    },
    async completeMultipart(): Promise<void> {
      throw new Error("local store does not use multipart uploads");
    },
    async abortMultipart(): Promise<void> {
      // nothing to clean up
    },

    async putFile(key, filePath, _contentType) {
      const dest = localPathForKey(key);
      ensureDir(dest);
      await copyFile(filePath, dest);
      return { bytes: statSync(dest).size };
    },

    async putText(key, text, _contentType) {
      const dest = localPathForKey(key);
      ensureDir(dest);
      await writeFile(dest, text, "utf8");
      return { bytes: Buffer.byteLength(text, "utf8") };
    },

    async getToFile(key, filePath) {
      mkdirSync(path.dirname(filePath), { recursive: true });
      await pipeline(createReadStream(localPathForKey(key)), createWriteStream(filePath));
    },

    async getText(key) {
      return readFile(localPathForKey(key), "utf8");
    },

    async downloadSource(key, _filename) {
      return { kind: "file", path: localPathForKey(key) };
    },

    async stat(key) {
      try {
        return { bytes: statSync(localPathForKey(key)).size };
      } catch {
        return null;
      }
    },
  };
}
