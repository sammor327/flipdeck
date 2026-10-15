// Render the Pre-Rift Shorts (PreRiftShort, 1080x1920 60 fps) from the props build_shorts.py wrote.
//   npx tsx scripts/prerift/render_shorts.ts --stills=0,6.5,30 [--only=<id>] [--layout=bubble]   # PNG gate frames
//   npx tsx scripts/prerift/render_shorts.ts [--only=<id>]                                       # the MP4s
// Each short renders muted, then ffmpeg lays its cut audio on (audio.wav, 48 kHz, faded at every seam) and
// writes <outDir>/<id>.mp4. The bundle uses the slim publicDir build_shorts.py fills (out/prerift-shorts/public),
// never flipdeck's 12 GB public/, and deletes itself when done.
import { execFileSync } from "child_process";
import { readFileSync, renameSync, rmSync } from "fs";
import path from "path";

const CFG = JSON.parse(readFileSync(path.join("scripts", "prerift", "shorts.json"), "utf-8"));
const ENTRY = path.join(process.cwd(), "src", "remotion", "prerift", "entry-shorts.ts");
const FFMPEG = path.join(process.cwd(), "node_modules", "ffmpeg-static", "ffmpeg.exe");

async function main() {
  const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
  const { bundle } = await import("@remotion/bundler");
  const { renderMedia, renderStill, selectComposition } = await import("@remotion/renderer");
  const work = path.resolve(CFG.work);
  const serveUrl = await bundle({ entryPoint: ENTRY, publicDir: path.join(work, "public") });
  try {
    for (const s of CFG.shorts as { id: string }[]) {
      if (arg("only") && s.id !== arg("only")) continue;
      const dir = path.join(work, s.id);
      const props = JSON.parse(readFileSync(path.join(dir, "props.json"), "utf-8"));
      if (arg("layout")) props.layout = arg("layout");
      const composition = await selectComposition({ serveUrl, id: "PreRiftShort", inputProps: props });
      const stills = arg("stills");
      if (stills) {
        for (const sec of stills.split(",").map(Number)) {
          const frame = Math.min(composition.durationInFrames - 1, Math.round(sec * 60));
          const out = path.join(dir, `still-${props.layout}-${sec}.png`);
          await renderStill({ composition, serveUrl, frame, inputProps: props, imageFormat: "png", output: out, timeoutInMilliseconds: 60000 });
          console.log("  still", out);
        }
        continue;
      }
      const t0 = Date.now();
      const muted = path.join(dir, "video.mp4");
      let last = 0;
      await renderMedia({
        composition, serveUrl, inputProps: props, codec: "h264", crf: 16, muted: true, outputLocation: muted,
        // one tab per browser: with several tabs a brand-font request has hung a render (2026-10-15)
        concurrency: 1, timeoutInMilliseconds: 120000, offthreadVideoCacheSizeInBytes: 512 * 1024 * 1024,
        onProgress: ({ progress, renderedFrames }) => {
          if (progress - last >= 0.1 || progress === 1) {
            last = progress;
            console.log(`  ${s.id} ${(progress * 100).toFixed(0)}%  ${renderedFrames} frames  ${(renderedFrames / ((Date.now() - t0) / 1000)).toFixed(1)} fps`);
          }
        },
      });
      const final = path.join(CFG.outDir, `${s.id}.mp4`);
      execFileSync(FFMPEG, ["-v", "error", "-y", "-i", muted, "-i", path.join(dir, "audio.wav"), "-map", "0:v", "-map", "1:a",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", final + ".tmp.mp4"], { stdio: "inherit" });
      renameSync(final + ".tmp.mp4", final);
      console.log(`wrote ${final} in ${((Date.now() - t0) / 60000).toFixed(1)} min`);
    }
  } finally {
    rmSync(serveUrl, { recursive: true, force: true });
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
