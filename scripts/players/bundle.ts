// A Remotion bundle that does not copy the whole public folder.
//
// `bundle()` copies `public/` into a fresh TEMP folder on every call and never
// removes it. With public/ at 11 GB (shorts source video, Riot PSD masters),
// one afternoon of renders left 395 copies and 153 GB behind and filled the
// drive mid-render (2026-10-12). The player and legend compositions read a
// few small folders and one legend art file each, so this stages exactly
// those into a throwaway public dir, bundles to a fixed output folder, and
// removes both when the render is done or dies.
//
// Real copies, not links: the bundler recreates a junction as a directory
// symlink, which Windows refuses without admin (EPERM).
import { cpSync, existsSync, mkdirSync, rmSync } from "fs";
import os from "os";
import path from "path";

const ENTRY = path.join(process.cwd(), "src", "remotion", "index.ts");

export interface BundleAssets {
  /** Public subfolders to stage whole, e.g. "brand", "players". */
  dirs: string[];
  /** Single files under public/ to stage, e.g. "legends/MasterYi.png". */
  files?: string[];
}

export async function withBundle<T>(assets: BundleAssets, run: (serveUrl: string) => Promise<T>): Promise<T> {
  const { bundle } = await import("@remotion/bundler");
  const scratch = path.join(os.tmpdir(), `flipdeck-players-${process.pid}`);
  const publicDir = path.join(scratch, "public");
  const outDir = path.join(scratch, "bundle");
  rmSync(scratch, { recursive: true, force: true });
  mkdirSync(publicDir, { recursive: true });
  const src = path.join(process.cwd(), "public");
  for (const dir of assets.dirs) {
    const from = path.join(src, dir);
    if (existsSync(from)) cpSync(from, path.join(publicDir, dir), { recursive: true });
  }
  for (const file of assets.files ?? []) {
    const from = path.join(src, file);
    if (!existsSync(from)) continue;
    mkdirSync(path.dirname(path.join(publicDir, file)), { recursive: true });
    cpSync(from, path.join(publicDir, file));
  }
  const cleanup = () => rmSync(scratch, { recursive: true, force: true });
  process.once("exit", cleanup);
  try {
    console.log("\nbundling…");
    const serveUrl = await bundle({ entryPoint: ENTRY, publicDir, outDir });
    return await run(serveUrl);
  } finally {
    cleanup();
    process.off("exit", cleanup);
  }
}
