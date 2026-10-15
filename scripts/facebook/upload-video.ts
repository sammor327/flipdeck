// Upload a video to a Facebook Page through the Graph API, then optionally
// post a first comment under it (decklist, timestamps, links).
//
//   npm run fb:upload -- --file "<video.mp4>" --title "<title>" \
//     --description-file "<description.txt>" [--format video|reel] \
//     [--first-comment-file "<comment.txt>"] [--dry-run]
//
// Credentials come from the environment, never from flags, so they stay out of
// shell history and out of git (.env is tracked in this repo):
//   FB_PAGE_ID            the Page's numeric id
//   FB_PAGE_ACCESS_TOKEN  a Page access token with pages_manage_posts
//   FB_GRAPH_VERSION      optional, defaults to v23.0
//
// --format video (default) uses the resumable /videos upload for the 16:9 cut.
// --format reel uses /video_reels for the 9:16 cut. --dry-run checks the inputs
// and prints the plan without contacting Facebook.
import { parseArgs } from "util";
import { open, readFile, stat } from "fs/promises";
import { openAsBlob } from "fs";
import path from "path";

const { values } = parseArgs({
  options: {
    file: { type: "string" },
    title: { type: "string" },
    "description-file": { type: "string" },
    "first-comment-file": { type: "string" },
    format: { type: "string", default: "video" },
    "dry-run": { type: "boolean", default: false },
  },
});

const VERSION = process.env.FB_GRAPH_VERSION ?? "v23.0";
const GRAPH = `https://graph.facebook.com/${VERSION}`;
// Video bytes go through the video host, as Meta's upload docs describe.
const GRAPH_VIDEO = `https://graph-video.facebook.com/${VERSION}`;
const TITLE_SOFT_LIMIT = 65;
// Published TES copy never uses em or en dashes.
const DASH = /[–—]/;

function fail(msg: string): never {
  console.error(`error: ${msg}`);
  process.exit(1);
}

function warn(msg: string) {
  console.warn(`warning: ${msg}`);
}

// Graph API errors come back as a JSON error object, so check it even on a 200.
async function graph<T = any>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const e = body.error ?? {};
    throw new Error(
      `Graph API ${res.status}: ${e.message ?? "no message"} (code ${e.code ?? "?"}, subcode ${e.error_subcode ?? "?"}, trace ${e.fbtrace_id ?? "?"})`,
    );
  }
  return body as T;
}

async function uploadVideo(
  pageId: string,
  token: string,
  file: string,
  size: number,
  title: string,
  description: string,
): Promise<string> {
  const endpoint = `${GRAPH_VIDEO}/${pageId}/videos`;
  const start = await graph<{
    video_id: string;
    upload_session_id: string;
    start_offset: string;
    end_offset: string;
  }>(
    await fetch(endpoint, {
      method: "POST",
      body: new URLSearchParams({ upload_phase: "start", file_size: String(size), access_token: token }),
    }),
  );
  const { video_id: videoId, upload_session_id: sessionId } = start;
  let offset = Number(start.start_offset);
  let end = Number(start.end_offset);

  const handle = await open(file, "r");
  try {
    // The server names the byte range it wants next, and an empty range ends the loop.
    while (offset < end) {
      const len = end - offset;
      const chunk = Buffer.alloc(len);
      const { bytesRead } = await handle.read(chunk, 0, len, offset);
      if (bytesRead !== len) throw new Error(`short read at byte ${offset}`);

      const form = new FormData();
      form.append("upload_phase", "transfer");
      form.append("upload_session_id", sessionId);
      form.append("start_offset", String(offset));
      form.append("access_token", token);
      form.append("video_file_chunk", new Blob([chunk]), "chunk.bin");
      const next = await graph<{ start_offset: string; end_offset: string }>(
        await fetch(endpoint, { method: "POST", body: form }),
      );
      if (Number(next.start_offset) <= offset) throw new Error(`upload stalled at byte ${offset}`);
      offset = Number(next.start_offset);
      end = Number(next.end_offset);
    }
  } finally {
    await handle.close();
  }
  if (offset !== size) throw new Error(`upload ended at byte ${offset} of ${size}`);

  await graph(
    await fetch(endpoint, {
      method: "POST",
      body: new URLSearchParams({
        upload_phase: "finish",
        upload_session_id: sessionId,
        title,
        description,
        published: "true",
        access_token: token,
      }),
    }),
  );
  return videoId;
}

async function uploadReel(pageId: string, token: string, file: string, description: string): Promise<string> {
  const endpoint = `${GRAPH}/${pageId}/video_reels`;
  const start = await graph<{ video_id: string; upload_url: string }>(
    await fetch(endpoint, {
      method: "POST",
      body: new URLSearchParams({ upload_phase: "start", access_token: token }),
    }),
  );

  // The bytes go to the upload host with the token in a header, not in the URL.
  const blob = await openAsBlob(file);
  await graph(
    await fetch(start.upload_url, {
      method: "POST",
      headers: { Authorization: `OAuth ${token}`, offset: "0", file_size: String(blob.size) },
      body: blob,
    }),
  );

  await graph(
    await fetch(endpoint, {
      method: "POST",
      body: new URLSearchParams({
        upload_phase: "finish",
        video_id: start.video_id,
        video_state: "PUBLISHED",
        description,
        access_token: token,
      }),
    }),
  );
  return start.video_id;
}

// Facebook can refuse a comment while it is still processing the video, so retry for a few minutes.
async function postFirstComment(videoId: string, token: string, message: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await graph<{ id: string }>(
        await fetch(`${GRAPH}/${videoId}/comments`, {
          method: "POST",
          body: new URLSearchParams({ message, access_token: token }),
        }),
      );
      return res.id;
    } catch (err) {
      if (attempt >= 10) throw err;
      console.log(`comment not accepted yet (attempt ${attempt}), retrying in 30s`);
      await new Promise((resolve) => setTimeout(resolve, 30_000));
    }
  }
}

async function main() {
  const format = values.format;
  if (format !== "video" && format !== "reel") fail(`--format must be video or reel, got "${format}"`);
  if (!values.file) fail("--file is required");
  const file = path.resolve(values.file);
  const { size } = await stat(file).catch(() => fail(`file not found: ${file}`));
  if (!/\.(mp4|mov)$/i.test(file)) warn("file is not .mp4 or .mov; Graph API may reject it");

  const title = values.title ?? "";
  if (format === "video" && !title) fail("--title is required for --format video");
  if (format === "reel" && title) warn("reel uploads send only the description, so --title is ignored");
  if (title.length > TITLE_SOFT_LIMIT) warn(`title is ${title.length} chars, over the ~${TITLE_SOFT_LIMIT} target`);

  const description = values["description-file"]
    ? (await readFile(values["description-file"], "utf8")).trim()
    : "";
  const firstComment = values["first-comment-file"]
    ? (await readFile(values["first-comment-file"], "utf8")).trim()
    : "";

  for (const [label, text] of [
    ["title", title],
    ["description", description],
    ["first comment", firstComment],
  ] as const) {
    if (DASH.test(text)) warn(`${label} contains an em or en dash; TES copy does not use them`);
  }

  if (values["dry-run"]) {
    console.log("dry run: nothing sent to Facebook");
    console.log(`  file         ${file} (${(size / 1024 / 1024).toFixed(1)} MB)`);
    console.log(
      `  format       ${format} via ${format === "reel" ? "/video_reels" : "/videos (resumable)"} on ${VERSION}`,
    );
    console.log(`  title        ${title ? `${title} (${title.length} chars)` : "none"}`);
    console.log(`  description  ${description.length} chars`);
    console.log(`  first comment ${firstComment ? `${firstComment.length} chars` : "none"}`);
    console.log(
      `  credentials  FB_PAGE_ID ${process.env.FB_PAGE_ID ? "set" : "NOT SET"}, FB_PAGE_ACCESS_TOKEN ${process.env.FB_PAGE_ACCESS_TOKEN ? "set" : "NOT SET"}`,
    );
    return;
  }

  const pageId = process.env.FB_PAGE_ID;
  const token = process.env.FB_PAGE_ACCESS_TOKEN;
  if (!pageId) fail("FB_PAGE_ID is not set");
  if (!token) fail("FB_PAGE_ACCESS_TOKEN is not set");

  const videoId =
    format === "reel"
      ? await uploadReel(pageId, token, file, description)
      : await uploadVideo(pageId, token, file, size, title, description);
  console.log(`uploaded ${format} ${videoId}`);

  if (firstComment) {
    try {
      const commentId = await postFirstComment(videoId, token, firstComment);
      console.log(`first comment posted ${commentId}`);
    } catch (err) {
      // The video is already uploaded, so report its id instead of hiding it behind a failed run.
      console.error(`video uploaded as ${videoId}, but the first comment failed: ${(err as Error).message}`);
      process.exitCode = 1;
    }
  }
}

main().catch((err) => {
  console.error(`error: ${(err as Error).message}`);
  process.exit(1);
});
