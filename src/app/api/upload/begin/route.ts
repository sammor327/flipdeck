// Start an upload. R2 mode returns a multipart target the browser slices
// against (parts PUT straight to R2 via presigned URLs); local mode returns a
// single streaming PUT URL on this app.

import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_BYTES) || 8 * 1024 * 1024 * 1024;

const BeginSchema = z.object({
  filename: z.string().min(1).max(200),
  bytes: z.number().int().positive(),
});

export async function POST(request: Request) {
  const parsed = BeginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  if (parsed.data.bytes > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: `file too large (max ${(MAX_UPLOAD_BYTES / 1024 ** 3).toFixed(0)} GB)` },
      { status: 413 }
    );
  }
  const store = await getStore();
  const target = await store.createUploadTarget(parsed.data.filename, parsed.data.bytes);
  return NextResponse.json(target);
}
