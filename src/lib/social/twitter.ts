// Minimal X/Twitter client — zero dependencies, node:crypto + global fetch.
// FlipDeck's philosophy is "no dependency where 80 lines of stdlib will do"
// (see src/lib/env.ts), and OAuth 1.0a user-context signing is exactly that.
//
// Flow: upload the PNG (v2 media endpoint, falling back to the legacy v1.1
// uploader for older API tiers), then create the tweet via POST /2/tweets.
// Both requests use multipart or JSON bodies, which RFC 5849 excludes from the
// signature base string — only oauth_* and query params are signed.

import { createHmac, randomBytes } from "crypto";

export interface TwitterCreds {
  apiKey: string; // consumer key
  apiSecret: string; // consumer secret
  accessToken: string;
  accessTokenSecret: string;
}

/** RFC 3986 percent-encoding (encodeURIComponent plus !'()*). */
export function percentEncode(s: string): string {
  return encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

/**
 * OAuth 1.0a HMAC-SHA1 signature. `params` must contain the oauth_* params
 * plus any query/form-urlencoded body params (multipart + JSON bodies are
 * excluded per spec). Exported for the RFC/Twitter-docs test vector.
 */
export function oauthSignature(
  method: string,
  baseUrl: string,
  params: Record<string, string>,
  consumerSecret: string,
  tokenSecret: string
): string {
  const paramString = Object.entries(params)
    .map(([k, v]) => [percentEncode(k), percentEncode(v)] as const)
    .sort(([ak, av], [bk, bv]) => (ak < bk ? -1 : ak > bk ? 1 : av < bv ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
  const base = [method.toUpperCase(), percentEncode(baseUrl), percentEncode(paramString)].join("&");
  const key = `${percentEncode(consumerSecret)}&${percentEncode(tokenSecret)}`;
  return createHmac("sha1", key).update(base).digest("base64");
}

/**
 * Authorization header for a request whose body does NOT participate in the
 * signature (multipart/JSON). `query` covers any URL query params, which do.
 */
export function oauthHeader(
  method: string,
  url: string,
  creds: TwitterCreds,
  query: Record<string, string> = {},
  // Injectable for tests; production uses real time + randomness.
  nonce: string = randomBytes(16).toString("hex"),
  timestamp: string = String(Math.floor(Date.now() / 1000))
): string {
  const oauth: Record<string, string> = {
    oauth_consumer_key: creds.apiKey,
    oauth_nonce: nonce,
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: timestamp,
    oauth_token: creds.accessToken,
    oauth_version: "1.0",
  };
  const signature = oauthSignature(method, url, { ...oauth, ...query }, creds.apiSecret, creds.accessTokenSecret);
  const header = { ...oauth, oauth_signature: signature };
  return (
    "OAuth " +
    Object.entries(header)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => `${percentEncode(k)}="${percentEncode(v)}"`)
      .join(", ")
  );
}

async function readBody(res: Response): Promise<string> {
  try {
    return await res.text();
  } catch {
    return "<unreadable body>";
  }
}

/** Upload a PNG, returning the media id to attach to a tweet. */
export async function uploadMedia(png: Buffer, creds: TwitterCreds): Promise<string> {
  const endpoints = [
    "https://api.x.com/2/media/upload", // current
    "https://upload.twitter.com/1.1/media/upload.json", // legacy fallback
  ];
  let lastError = "";
  for (const url of endpoints) {
    const form = new FormData();
    form.append("media", new Blob([new Uint8Array(png)], { type: "image/png" }), "movers.png");
    form.append("media_category", "tweet_image");
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: oauthHeader("POST", url, creds) },
      body: form,
    });
    if (res.ok) {
      const json = (await res.json()) as {
        data?: { id?: string };
        media_id_string?: string;
      };
      const id = json.data?.id ?? json.media_id_string;
      if (id) return id;
      lastError = `${url}: 2xx but no media id in response`;
      continue;
    }
    lastError = `${url}: HTTP ${res.status} — ${await readBody(res)}`;
    // 404/410 → endpoint not available on this tier; try the fallback.
    // Auth/permission errors won't improve on the other endpoint, but trying
    // costs one request and keeps this logic simple.
  }
  throw new Error(`media upload failed: ${lastError}`);
}

// ── Video (chunked upload) ───────────────────────────────────────────────────

const VIDEO_CHUNK_BYTES = 4 * 1024 * 1024; // API limit is 5MB per APPEND
const STATUS_POLL_CAP_MS = 120_000;

/** Split a buffer into upload chunks. Exported for tests. */
export function chunkBuffer(buf: Buffer, size = VIDEO_CHUNK_BYTES): Buffer[] {
  const chunks: Buffer[] = [];
  for (let off = 0; off < buf.length; off += size) chunks.push(buf.subarray(off, off + size));
  return chunks;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface ProcessingInfo {
  state?: string;
  check_after_secs?: number;
  error?: { name?: string; message?: string };
}

/** Wait out Twitter's async video processing; throws when processing fails. */
async function awaitProcessing(
  first: ProcessingInfo | undefined,
  poll: () => Promise<ProcessingInfo | undefined>
): Promise<void> {
  let info = first;
  const deadline = Date.now() + STATUS_POLL_CAP_MS;
  while (info && (info.state === "pending" || info.state === "in_progress")) {
    if (Date.now() > deadline) throw new Error("video processing timed out");
    await sleep(Math.min(10, info.check_after_secs ?? 2) * 1000);
    info = await poll();
  }
  if (info?.state === "failed") {
    throw new Error(`video processing failed: ${info.error?.name ?? ""} ${info.error?.message ?? ""}`.trim());
  }
}

/** v2 chunked upload: initialize → append×N → finalize → poll status. */
async function uploadVideoV2(mp4: Buffer, creds: TwitterCreds): Promise<string> {
  const base = "https://api.x.com/2/media/upload";

  const initRes = await fetch(`${base}/initialize`, {
    method: "POST",
    headers: { Authorization: oauthHeader("POST", `${base}/initialize`, creds), "Content-Type": "application/json" },
    body: JSON.stringify({ media_type: "video/mp4", total_bytes: mp4.length, media_category: "tweet_video" }),
  });
  if (!initRes.ok) throw new Error(`v2 initialize: HTTP ${initRes.status} — ${await readBody(initRes)}`);
  const mediaId = ((await initRes.json()) as { data?: { id?: string } }).data?.id;
  if (!mediaId) throw new Error("v2 initialize: no media id in response");

  const chunks = chunkBuffer(mp4);
  for (let i = 0; i < chunks.length; i++) {
    const url = `${base}/${mediaId}/append`;
    const form = new FormData();
    form.append("media", new Blob([new Uint8Array(chunks[i])]), "chunk");
    form.append("segment_index", String(i));
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: oauthHeader("POST", url, creds) },
      body: form,
    });
    if (!res.ok) throw new Error(`v2 append #${i}: HTTP ${res.status} — ${await readBody(res)}`);
  }

  const finRes = await fetch(`${base}/${mediaId}/finalize`, {
    method: "POST",
    headers: { Authorization: oauthHeader("POST", `${base}/${mediaId}/finalize`, creds) },
  });
  if (!finRes.ok) throw new Error(`v2 finalize: HTTP ${finRes.status} — ${await readBody(finRes)}`);
  const fin = (await finRes.json()) as { data?: { processing_info?: ProcessingInfo } };

  await awaitProcessing(fin.data?.processing_info, async () => {
    const query = { command: "STATUS", media_id: mediaId };
    const res = await fetch(`${base}?command=STATUS&media_id=${mediaId}`, {
      headers: { Authorization: oauthHeader("GET", base, creds, query) },
    });
    if (!res.ok) throw new Error(`v2 status: HTTP ${res.status} — ${await readBody(res)}`);
    return ((await res.json()) as { data?: { processing_info?: ProcessingInfo } }).data?.processing_info;
  });
  return mediaId;
}

/** Legacy v1.1 chunked upload (INIT/APPEND/FINALIZE/STATUS) as a fallback. */
async function uploadVideoV1(mp4: Buffer, creds: TwitterCreds): Promise<string> {
  const url = "https://upload.twitter.com/1.1/media/upload.json";

  const post = async (fields: Record<string, string>, media?: Buffer) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    if (media) form.append("media", new Blob([new Uint8Array(media)]), "chunk");
    return fetch(url, { method: "POST", headers: { Authorization: oauthHeader("POST", url, creds) }, body: form });
  };

  const initRes = await post({
    command: "INIT",
    total_bytes: String(mp4.length),
    media_type: "video/mp4",
    media_category: "tweet_video",
  });
  if (!initRes.ok) throw new Error(`v1.1 INIT: HTTP ${initRes.status} — ${await readBody(initRes)}`);
  const mediaId = ((await initRes.json()) as { media_id_string?: string }).media_id_string;
  if (!mediaId) throw new Error("v1.1 INIT: no media id in response");

  const chunks = chunkBuffer(mp4);
  for (let i = 0; i < chunks.length; i++) {
    const res = await post({ command: "APPEND", media_id: mediaId, segment_index: String(i) }, chunks[i]);
    if (!res.ok) throw new Error(`v1.1 APPEND #${i}: HTTP ${res.status} — ${await readBody(res)}`);
  }

  const finRes = await post({ command: "FINALIZE", media_id: mediaId });
  if (!finRes.ok) throw new Error(`v1.1 FINALIZE: HTTP ${finRes.status} — ${await readBody(finRes)}`);
  const fin = (await finRes.json()) as { processing_info?: ProcessingInfo };

  await awaitProcessing(fin.processing_info, async () => {
    const query = { command: "STATUS", media_id: mediaId };
    const res = await fetch(`${url}?command=STATUS&media_id=${mediaId}`, {
      headers: { Authorization: oauthHeader("GET", url, creds, query) },
    });
    if (!res.ok) throw new Error(`v1.1 STATUS: HTTP ${res.status} — ${await readBody(res)}`);
    return ((await res.json()) as { processing_info?: ProcessingInfo }).processing_info;
  });
  return mediaId;
}

/** Upload an MP4 for tweeting: v2 chunked flow, legacy v1.1 as fallback. */
export async function uploadVideo(mp4: Buffer, creds: TwitterCreds): Promise<string> {
  try {
    return await uploadVideoV2(mp4, creds);
  } catch (v2Err) {
    try {
      return await uploadVideoV1(mp4, creds);
    } catch (v1Err) {
      throw new Error(`video upload failed on both endpoints.\n  v2: ${v2Err}\n  v1.1: ${v1Err}`);
    }
  }
}

/** Upload video + tweet in one call. Returns the tweet id and canonical URL. */
export async function postVideoTweet(
  text: string,
  mp4: Buffer,
  creds: TwitterCreds
): Promise<{ tweetId: string; url: string }> {
  const mediaId = await uploadVideo(mp4, creds);
  const tweetId = await postTweet(text, mediaId, creds);
  return { tweetId, url: `https://x.com/i/web/status/${tweetId}` };
}

/** Create the tweet. Returns the tweet id. */
export async function postTweet(text: string, mediaId: string, creds: TwitterCreds): Promise<string> {
  const url = "https://api.x.com/2/tweets";
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: oauthHeader("POST", url, creds),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text, media: { media_ids: [mediaId] } }),
  });
  if (!res.ok) throw new Error(`tweet failed: HTTP ${res.status} — ${await readBody(res)}`);
  const json = (await res.json()) as { data?: { id?: string } };
  if (!json.data?.id) throw new Error(`tweet failed: 2xx but no tweet id — ${JSON.stringify(json)}`);
  return json.data.id;
}

/** Read TWITTER_* env vars; null when any are missing (caller decides how loud to be). */
export function credsFromEnv(env: Record<string, string | undefined> = process.env): TwitterCreds | null {
  const apiKey = env.TWITTER_API_KEY;
  const apiSecret = env.TWITTER_API_SECRET;
  const accessToken = env.TWITTER_ACCESS_TOKEN;
  const accessTokenSecret = env.TWITTER_ACCESS_TOKEN_SECRET;
  if (!apiKey || !apiSecret || !accessToken || !accessTokenSecret) return null;
  return { apiKey, apiSecret, accessToken, accessTokenSecret };
}

/** Upload + tweet in one call. Returns the tweet id and a canonical URL. */
export async function postImageTweet(
  text: string,
  png: Buffer,
  creds: TwitterCreds
): Promise<{ tweetId: string; url: string }> {
  const mediaId = await uploadMedia(png, creds);
  const tweetId = await postTweet(text, mediaId, creds);
  return { tweetId, url: `https://x.com/i/web/status/${tweetId}` };
}
