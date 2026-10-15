// Serves a running job's scratch media (the ffmpeg-cut clips) to Remotion's
// headless Chrome on this same machine. Localhost-only: through the tunnel the
// Host header is the public hostname, so friends can never reach scratch
// files. Range requests are honored — OffthreadVideo's frame extraction seeks.

import { createReadStream, statSync } from "fs";
import path from "path";
import { Readable } from "stream";
import { NextResponse } from "next/server";
import { scratchDir } from "@/lib/jobs/paths";

export const dynamic = "force-dynamic";

function isLocalHost(request: Request): boolean {
  const host = request.headers.get("host") ?? "";
  return host.startsWith("localhost") || host.startsWith("127.0.0.1");
}

export async function GET(
  request: Request,
  { params }: { params: { id: string; file: string[] } }
) {
  if (!isLocalHost(request)) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (!/^[\w-]+$/.test(params.id)) return NextResponse.json({ error: "bad id" }, { status: 400 });

  const mediaDir = path.join(scratchDir(params.id), "media");
  const rel = params.file.join("/");
  if (rel.split("/").some((p) => !p || p === "." || p === "..")) {
    return NextResponse.json({ error: "bad path" }, { status: 400 });
  }
  const filePath = path.join(mediaDir, ...rel.split("/"));

  let size: number;
  try {
    size = statSync(filePath).size;
  } catch {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const contentType = filePath.endsWith(".mp4") ? "video/mp4" : "application/octet-stream";
  const range = request.headers.get("range");
  const m = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start >= size || start > end) {
      return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    return new NextResponse(
      Readable.toWeb(createReadStream(filePath, { start, end })) as unknown as ReadableStream,
      {
        status: 206,
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(end - start + 1),
          "Content-Range": `bytes ${start}-${end}/${size}`,
          "Accept-Ranges": "bytes",
        },
      }
    );
  }

  return new NextResponse(Readable.toWeb(createReadStream(filePath)) as unknown as ReadableStream, {
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(size),
      "Accept-Ranges": "bytes",
    },
  });
}
