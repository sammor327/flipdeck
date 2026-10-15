// Download one job output. R2 mode 302s to a presigned GET (the bytes come
// straight from Cloudflare, not through the tunnel); local mode streams the
// file from disk.

import { createReadStream, statSync } from "fs";
import { Readable } from "stream";
import { NextResponse } from "next/server";
import { getJob } from "@/lib/jobs/store";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string; index: string } }
) {
  const job = await getJob(params.id);
  const output = job?.outputs[Number(params.index)];
  if (!job || !output) return NextResponse.json({ error: "not found" }, { status: 404 });

  const filename = output.key.split("/").pop() || "download";
  const store = await getStore();
  const source = await store.downloadSource(output.key, filename);
  if (source.kind === "redirect") return NextResponse.redirect(source.url, 302);

  let size: number;
  try {
    size = statSync(source.path).size;
  } catch {
    return NextResponse.json({ error: "output file missing" }, { status: 410 });
  }
  return new NextResponse(Readable.toWeb(createReadStream(source.path)) as unknown as ReadableStream, {
    headers: {
      "Content-Type": output.contentType,
      "Content-Length": String(size),
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
