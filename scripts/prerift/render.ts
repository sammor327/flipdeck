// Render Blevins' Radiance Pre-Rift guide (PreRiftGuide, 1920x1080 60 fps).
//   npx tsx scripts/prerift/render.ts <publicDir> --stills=600,2400        # check frames as PNGs
//   npx tsx scripts/prerift/render.ts <publicDir> --range=0-1199           # a test stretch as MP4
//   npx tsx scripts/prerift/render.ts <publicDir> [--chunks=12]            # the whole video
// The whole video renders as muted chunks, each in its own process: a stalled frame on a busy machine
// (2026-10-15: a delayRender timeout at 45% took the whole process down with an EPIPE) costs one chunk,
// which is retried; finished chunks are kept on a re-run. ffmpeg then joins them and lays the cut's
// audio on once, so no chunk seam can touch the sound.
// publicDir holds only what this video uses: deck-cards/RAD-*.webp, brand/ (fonts, tes-logo.png),
// prerift-mock/review-plate.jpg, prerift/first_pass.mp4 + prerift/cut_audio_norm.wav. Bundling flipdeck's
// full public/ copies 12 GB into %TEMP% per run and nothing cleans it up; this deletes its own bundle.
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "fs";
import { execFileSync, spawn } from "child_process";
import os from "os";
import path from "path";

const OUT = path.join(process.cwd(), "out", "prerift");
// its own entry: only this composition, so no other comp loads its fonts or assets into the render
const ENTRY = path.join(process.cwd(), "src", "remotion", "prerift", "entry.ts");

async function main() {
  const publicDir = process.argv[2];
  if (!publicDir || publicDir.startsWith("--")) throw new Error("usage: render.ts <publicDir> [--stills=f,f] [--range=a-b]");
  const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
  const { bundle } = await import("@remotion/bundler");
  const { renderMedia, renderStill, selectComposition } = await import("@remotion/renderer");
  mkdirSync(OUT, { recursive: true });
  // a chunk child reuses the driver's bundle
  const child = arg("serve");
  const serveUrl = child ?? (await bundle({ entryPoint: ENTRY, publicDir: path.resolve(publicDir) }));
  try {
    const composition = await selectComposition({ serveUrl, id: "PreRiftGuide", inputProps: {} });
    const stills = arg("stills");
    if (stills) {
      for (const f of stills.split(",").map(Number)) {
        await renderStill({ composition, serveUrl, frame: f, imageFormat: "png", output: path.join(OUT, `still-${f}.png`) });
        console.log("  still", f);
      }
      return;
    }
    const range = arg("range")?.split("-").map(Number) as [number, number] | undefined;
    const common = {
      composition, serveUrl, codec: "h264" as const, crf: 18,
      // One tab per browser. With six tabs in one browser, one tab's brand-font request never completed
      // and the render died at the delayRender timeout every time (2026-10-15); a single tab never has.
      // Parallelism comes from running several of these processes at once instead.
      concurrency: Number(arg("conc") ?? 1), offthreadVideoCacheSizeInBytes: 512 * 1024 * 1024,
      timeoutInMilliseconds: 120000,
    };
    const progress = (label: string, t0: number) => {
      let last = 0;
      return ({ progress, renderedFrames }: { progress: number; renderedFrames: number }) => {
        if (progress - last >= 0.05 || progress === 1) {
          last = progress;
          console.log(`  ${label} ${(progress * 100).toFixed(0)}%  ${renderedFrames} frames  ${(renderedFrames / ((Date.now() - t0) / 1000)).toFixed(1)} fps`);
        }
      };
    };
    if (range) {
      const t0 = Date.now();
      const output = path.join(OUT, `test-${range[0]}-${range[1]}.mp4`);
      await renderMedia({ ...common, outputLocation: output, frameRange: range, onProgress: progress("test", t0) });
      console.log("wrote", output);
      return;
    }
    const part = arg("part");
    if (part) {
      const [a, b] = part.split("-").map(Number);
      const t0 = Date.now();
      const out = arg("out")!;
      await renderMedia({ ...common, muted: true, outputLocation: out + ".tmp.mp4", frameRange: [a, b], onProgress: progress(`frames ${a}-${b}`, t0) });
      renameSync(out + ".tmp.mp4", out);
      console.log(`  done ${path.basename(out)} in ${((Date.now() - t0) / 60000).toFixed(1)} min`);
      return;
    }
    const n = Number(arg("chunks") ?? 24);
    const workers = Number(arg("workers") ?? 6);
    const total = composition.durationInFrames;
    const dir = path.join(OUT, "chunks");
    mkdirSync(dir, { recursive: true });
    const tsx = path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");
    const jobs = Array.from({ length: n }, (_, k) => {
      const a = Math.floor((total * k) / n), b = Math.floor((total * (k + 1)) / n) - 1;
      return { k, a, b, out: path.join(dir, `part-${String(k).padStart(2, "0")}-${a}-${b}.mp4`) };
    });
    const parts = jobs.map((j) => j.out);
    const runOne = (j: (typeof jobs)[number]) => new Promise<number>((resolve) => {
      const c = spawn(process.execPath, [tsx, __filename, publicDir, `--serve=${serveUrl}`, `--part=${j.a}-${j.b}`, `--out=${j.out}`], { stdio: ["ignore", "pipe", "pipe"] });
      const tag = `[${String(j.k + 1).padStart(2)}/${n}]`;
      const relay = (d: Buffer) => d.toString().split(/\r?\n/).filter((l) => /done|%|rror|cleared/.test(l)).forEach((l) => console.log(tag, l.trim().slice(0, 200)));
      c.stdout.on("data", relay); c.stderr.on("data", relay);
      c.on("close", (code) => resolve(code ?? 1));
    });
    const queue = jobs.filter((j) => { if (existsSync(j.out)) { console.log("  keep", path.basename(j.out)); return false; } return true; });
    const attempts = new Map<number, number>();
    // staggered starts: six processes copying the 100 MB cut at the same instant made three of them read
    // frames off a half-written copy ("No frame found at position ...")
    await Promise.all(Array.from({ length: workers }, async (_, w) => {
      await new Promise((r) => setTimeout(r, w * 20000));
      for (let j = queue.shift(); j; j = queue.shift()) {
        const tries = (attempts.get(j.k) ?? 0) + 1;
        attempts.set(j.k, tries);
        const code = await runOne(j);
        if (code === 0 && existsSync(j.out)) continue;
        rmSync(j.out + ".tmp.mp4", { force: true });
        if (tries >= 4) throw new Error(`part ${j.k + 1} failed ${tries} times`);
        console.log(`  part ${j.k + 1} failed (attempt ${tries}), requeued`);
        queue.push(j);
      }
    }));
    const list = path.join(dir, "list.txt");
    writeFileSync(list, parts.map((p) => `file '${p.replace(/\\/g, "/")}'`).join("\n"));
    const ffmpeg = path.join(process.cwd(), "node_modules", "ffmpeg-static", "ffmpeg.exe");
    const output = path.join(OUT, "Blevins Radiance Pre-Rift Guide 1080p.mp4");
    execFileSync(ffmpeg, ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list,
      "-i", path.join(path.resolve(publicDir), "prerift", "cut_audio_norm.wav"),
      "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", output], { stdio: "inherit" });
    console.log("wrote", output);
  } finally {
    if (!child) rmSync(serveUrl, { recursive: true, force: true });
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
