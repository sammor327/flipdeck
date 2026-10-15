import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore, storageMode } from "@/lib/store";

export const dynamic = "force-dynamic";

const AbortSchema = z.object({ key: z.string().min(1), uploadId: z.string().min(1) });

export async function POST(request: Request) {
  if (storageMode() !== "r2") return NextResponse.json({ ok: true });
  const parsed = AbortSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const store = await getStore();
  await store.abortMultipart(parsed.data.key, parsed.data.uploadId).catch(() => {});
  return NextResponse.json({ ok: true });
}
