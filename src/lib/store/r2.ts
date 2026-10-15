// Cloudflare R2 store backend over the S3 API. The design goal is that big
// files never transit the home tunnel: browsers PUT parts straight to R2 with
// presigned URLs, and downloads 302 to presigned GETs. The PC only moves job
// inputs/outputs, at its (faster) downstream rate.
//
// Required env: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY,
// R2_BUCKET. The bucket needs a CORS rule allowing PUT from the platform
// origin (documented in docs/tes-tools-ops.md).

import { createReadStream, createWriteStream, mkdirSync, statSync } from "fs";
import path from "path";
import { pipeline } from "stream/promises";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { FileStore, UploadTarget } from "./index";
import { safeFilename } from "./index";

/** ~95 MB: comfortably over R2's 5 MiB multipart minimum, well under its 5 GiB part cap. */
const PART_SIZE = 95 * 1024 * 1024;
const PRESIGN_TTL_SECONDS = 3600;

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`STORAGE_MODE=r2 but ${name} is not set`);
  return v;
}

export function createR2Store(): FileStore {
  const bucket = required("R2_BUCKET");
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${required("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: required("R2_ACCESS_KEY_ID"),
      secretAccessKey: required("R2_SECRET_ACCESS_KEY"),
    },
  });

  return {
    async createUploadTarget(filename: string, _bytes: number): Promise<UploadTarget> {
      const key = `uploads/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}/${safeFilename(filename)}`;
      const { UploadId } = await client.send(
        new CreateMultipartUploadCommand({ Bucket: bucket, Key: key })
      );
      if (!UploadId) throw new Error("R2 did not return an upload id");
      return { key, mode: "r2-multipart", uploadId: UploadId, partSize: PART_SIZE };
    },

    async signPartUrl(key, uploadId, partNumber) {
      return getSignedUrl(
        client,
        new UploadPartCommand({ Bucket: bucket, Key: key, UploadId: uploadId, PartNumber: partNumber }),
        { expiresIn: PRESIGN_TTL_SECONDS }
      );
    },

    async completeMultipart(key, uploadId, parts) {
      await client.send(
        new CompleteMultipartUploadCommand({
          Bucket: bucket,
          Key: key,
          UploadId: uploadId,
          MultipartUpload: {
            Parts: parts
              .slice()
              .sort((a, b) => a.partNumber - b.partNumber)
              .map((p) => ({ PartNumber: p.partNumber, ETag: p.etag })),
          },
        })
      );
    },

    async abortMultipart(key, uploadId) {
      await client.send(new AbortMultipartUploadCommand({ Bucket: bucket, Key: key, UploadId: uploadId }));
    },

    async putFile(key, filePath, contentType) {
      const bytes = statSync(filePath).size;
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: createReadStream(filePath),
          ContentLength: bytes,
          ContentType: contentType,
        })
      );
      return { bytes };
    },

    async putText(key, text, contentType) {
      const body = Buffer.from(text, "utf8");
      await client.send(
        new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType })
      );
      return { bytes: body.byteLength };
    },

    async getToFile(key, filePath) {
      mkdirSync(path.dirname(filePath), { recursive: true });
      const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      if (!res.Body) throw new Error(`empty body for ${key}`);
      await pipeline(res.Body as NodeJS.ReadableStream, createWriteStream(filePath));
    },

    async getText(key) {
      const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      if (!res.Body) throw new Error(`empty body for ${key}`);
      return res.Body.transformToString("utf8");
    },

    async downloadSource(key, filename) {
      const url = await getSignedUrl(
        client,
        new GetObjectCommand({
          Bucket: bucket,
          Key: key,
          ResponseContentDisposition: `attachment; filename="${safeFilename(filename)}"`,
        }),
        { expiresIn: PRESIGN_TTL_SECONDS }
      );
      return { kind: "redirect", url };
    },

    async stat(key) {
      try {
        const res = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        return { bytes: res.ContentLength ?? 0 };
      } catch {
        return null;
      }
    },
  };
}
