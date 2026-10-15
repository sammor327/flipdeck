// Finish (or abort) an R2 multipart upload.

import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore, storageMode } from "@/lib/store";

export const dynamic = "force-dynamic";

const CompleteSchema = z.object({
  key: z.string().min(1),
  uploadId: z.string().min(1),
  parts: z.array(z.object({ partNumber: z.number().int().min(1), etag: z.string().min(1) })).min(1),
});

export async function POST(request: Request) {
  if (storageMode() !== "r2") return NextResponse.json({ error: "not in r2 mode" }, { status: 400 });
  const parsed = CompleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const store = await getStore();
  await store.completeMultipart(parsed.data.key, parsed.data.uploadId, parsed.data.parts);
  const stat = await store.stat(parsed.data.key);
  return NextResponse.json({ key: parsed.data.key, bytes: stat?.bytes ?? 0 });
}
