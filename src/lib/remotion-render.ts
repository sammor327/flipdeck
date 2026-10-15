// Shared Remotion machinery for every server-side render in the app: the
// webpack bundle cache and the headless-Chrome render queue that used to live
// inside the decklist render route. The job pipelines (movers video, shorts)
// and the decklist route all render through here so two Chrome renders never
// race on one box, and all of them reuse one bundle per process.
//
// Remotion is only ever imported dynamically — image-only code paths must not
// pay for webpack.

import { readdirSync, statSync } from "fs";
import path from "path";

const ENTRY = path.join(process.cwd(), "src", "remotion", "index.ts");

const g = globalThis as typeof globalThis & {
  __flipdeckBundle?: { stamp: number; serveUrl: Promise<string> };
  __flipdeckRenderQueue?: Promise<unknown>;
};

/** Newest mtime under the trees a bundle bakes in. */
function newestMtime(dir: string): number {
  let newest = 0;
  let entries: ReturnType<typeof readdirSync>;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name !== "node_modules") newest = Math.max(newest, newestMtime(p));
    } else {
      newest = Math.max(newest, statSync(p).mtimeMs);
    }
  }
  return newest;
}

/**
 * bundle() snapshots src AND public/ into its output, so a cached bundle goes
 * stale two ways: a composition edit during dev, and — worse — art the resolve
 * route vendored for a NEWER deck than the snapshot. The cache is therefore
 * keyed on the newest mtime across everything the bundle bakes in; untouched
 * sources reuse the cache, anything fresher rebundles.
 */
export function bundleFresh(): Promise<string> {
  const root = process.cwd();
  const stamp = Math.max(
    ...["src", "public", "remotion.config.ts"].map((p) => {
      const abs = path.join(root, p);
      try {
        return statSync(abs).isDirectory() ? newestMtime(abs) : statSync(abs).mtimeMs;
      } catch {
        return 0;
      }
    })
  );

  if (!g.__flipdeckBundle || g.__flipdeckBundle.stamp < stamp) {
    const serveUrl = (async () => {
      const { bundle } = await import("@remotion/bundler");
      return bundle({ entryPoint: ENTRY });
    })().catch((err) => {
      g.__flipdeckBundle = undefined; // don't cache a failed bundle
      throw err;
    });
    g.__flipdeckBundle = { stamp, serveUrl };
  }
  return g.__flipdeckBundle.serveUrl;
}

/**
 * Serialise a Chrome render onto the process-wide queue. A failure in an
 * earlier render must not poison later ones, so the chain swallows upstream
 * rejections while each caller still sees its own result/failure.
 */
export function enqueueRender<T>(run: () => Promise<T>): Promise<T> {
  const queued = (g.__flipdeckRenderQueue ?? Promise.resolve()).catch(() => undefined).then(run);
  g.__flipdeckRenderQueue = queued.catch(() => undefined);
  return queued;
}
