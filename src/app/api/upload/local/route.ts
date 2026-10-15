// Local-mode upload: one streaming PUT of the whole file into STORAGE_DIR.
// Only exists so the platform runs end-to-end before R2 credentials are set.

import { NextResponse } from "next/server";
import { storageMode, sanitizeKey } from "@/lib/store";
import { writeLocalStream } from "@/lib/store/local";

export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  if (storageMode() !== "local") return NextResponse.json({ error: "not in local mode" }, { status: 400 });
  const key = new URL(request.url).searchParams.get("key");
  if (!key || !key.startsWith("uploads/")) return NextResponse.json({ error: "bad key" }, { status: 400 });
  if (!request.body) return NextResponse.json({ error: "empty body" }, { status: 400 });
  const { bytes } = await writeLocalStream(sanitizeKey(key), request.body);
  return NextResponse.json({ key, bytes });
}
