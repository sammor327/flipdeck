// Presign one multipart part URL (R2 mode). Signed per part on demand so a
// 60-part upload doesn't front-load 60 signatures.

import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore, storageMode } from "@/lib/store";

export const dynamic = "force-dynamic";

const SignSchema = z.object({
  key: z.string().min(1),
  uploadId: z.string().min(1),
  partNumber: z.number().int().min(1).max(10000),
});

export async function POST(request: Request) {
  if (storageMode() !== "r2") return NextResponse.json({ error: "not in r2 mode" }, { status: 400 });
  const parsed = SignSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const store = await getStore();
  const url = await store.signPartUrl(parsed.data.key, parsed.data.uploadId, parsed.data.partNumber);
  return NextResponse.json({ url });
}
