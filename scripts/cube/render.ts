// Batch-render the Riftbound Cube graphics set: a PNG per graphic for stills
// (the deliverable — thumbnails, community posts, the pinned comment), an MP4
// per graphic for the edit, and optionally alpha-channel ProRes for graphics
// keyed over footage.
//
//   npx tsx scripts/cube/render.ts --stills         # PNGs only (fast)
//   npx tsx scripts/cube/render.ts --stills --alpha # transparent PNGs (<id>-alpha.png)
//   npx tsx scripts/cube/render.ts                  # landscape MP4s + PNGs
//   npx tsx scripts/cube/render.ts --videos         # MP4s only
//   npx tsx scripts/cube/render.ts --loops          # 5s seamless loop MP4s only
//   npx tsx scripts/cube/render.ts --reel           # the stitched reel too
//   npx tsx scripts/cube/render.ts --vertical       # 1080x1920 cut instead
//   npx tsx scripts/cube/render.ts --alpha          # ProRes 4444, no background
//   npx tsx scripts/cube/render.ts --only=theme-grid,excess
//
// `--loops` writes <id>-loop.mp4: the graphic held at its settled frame with
// loop-safe ambient motion, so it can repeat under a talking head indefinitely.
// The plain `--videos` MP4s instead play the reveal once and stop.
//
// Stills sample each graphic's settled frame (see settledFrame in timeline.ts),
// so the PNG is the graphic with every element landed and nothing mid-fade.
import { mkdirSync, rmSync, statSync } from "fs";
import path from "path";
import { LOOP_SECONDS } from "../../src/remotion/cube/CubeLoop";
import { GRAPHICS, frames, settledFrame, reelFrames, type GraphicId } from "../../src/remotion/cube/timeline";

const OUT_DIR = path.join(process.cwd(), "out", "cube");
const ENTRY = path.join(process.cwd(), "src", "remotion", "index.ts");

interface Options {
  stills: boolean;
  videos: boolean;
  loops: boolean;
  reel: boolean;
  vertical: boolean;
  alpha: boolean;
  only: Set<GraphicId> | null;
}

function parseArgs(argv: string[]): Options {
  const flags = new Set(argv.filter((a) => a.startsWith("--") && !a.startsWith("--only=")));
  const onlyArg = argv.find((a) => a.startsWith("--only="));
  const only = onlyArg
    ? new Set(onlyArg.slice("--only=".length).split(",").map((s) => s.trim()) as GraphicId[])
    : null;

  // Bare invocation means "everything for the edit": stills and reveal videos.
  // Loops are opt-in, because they are a separate deliverable rather than a
  // second copy of the same thing.
  const loops = flags.has("--loops");
  const explicit = flags.has("--stills") || flags.has("--videos") || loops;
  return {
    stills: flags.has("--stills") || !explicit,
    videos: flags.has("--videos") || !explicit,
    loops,
    reel: flags.has("--reel"),
    vertical: flags.has("--vertical"),
    alpha: flags.has("--alpha"),
    only,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const targets = GRAPHICS.filter((g) => !opts.only || opts.only.has(g.id));
  if (opts.only) {
    const unknown = [...opts.only].filter((id) => !GRAPHICS.some((g) => g.id === id));
    if (unknown.length) throw new Error(`unknown graphic id(s): ${unknown.join(", ")}`);
  }

  const { bundle } = await import("@remotion/bundler");
  const { renderMedia, renderStill, selectComposition } = await import("@remotion/renderer");

  mkdirSync(OUT_DIR, { recursive: true });
  console.log("bundling…");
  const serveUrl = await bundle({ entryPoint: ENTRY });
  // bundle() copies ALL of public/ (12 GB by Oct 2026) into %TEMP% and never
  // removes it; a batch of renders filled C: to 0 bytes on 2026-10-15
  process.on("exit", () => rmSync(serveUrl, { recursive: true, force: true }));

  const suffix = opts.vertical ? "-vertical" : "";
  const label = opts.alpha ? " (alpha)" : "";
  console.log(
    `${targets.length} graphic(s)${label} → ${path.relative(process.cwd(), OUT_DIR)}${opts.reel ? " (+ reel)" : ""}`
  );

  for (const graphic of targets) {
    // Landscape ships one composition per graphic so each is previewable in
    // Studio by name; the vertical cut is one prop-driven composition.
    const compositionId = opts.vertical ? "CubeGraphicVertical" : `Cube-${graphic.id}`;
    const inputProps = { id: graphic.id, transparent: opts.alpha };
    const composition = await selectComposition({ serveUrl, id: compositionId, inputProps });
    const base = path.join(OUT_DIR, `${graphic.id}${suffix}`);

    if (opts.stills) {
      // Alpha stills get their own suffix so they never clobber the normal set.
      const stillPath = `${base}${opts.alpha ? "-alpha" : ""}.png`;
      await renderStill({
        composition,
        serveUrl,
        inputProps,
        imageFormat: "png",
        frame: settledFrame(graphic),
        output: stillPath,
      });
      console.log(`  still  ${path.basename(stillPath)}  (frame ${settledFrame(graphic)}/${frames(graphic)})`);
    }

    if (opts.videos) {
      const output = `${base}${opts.alpha ? ".mov" : ".mp4"}`;
      await renderMedia({
        composition,
        serveUrl,
        inputProps,
        // ProRes 4444 + yuva444p10le is the combination that actually carries an
        // alpha channel into an NLE; H.264 has nowhere to put one.
        ...(opts.alpha
          ? { codec: "prores" as const, proResProfile: "4444" as const, pixelFormat: "yuva444p10le" as const }
          : { codec: "h264" as const, crf: 18, pixelFormat: "yuv420p" as const }),
        imageFormat: opts.alpha ? "png" : "jpeg",
        concurrency: 8,
        timeoutInMilliseconds: 180000,
        outputLocation: output,
      });
      const mb = (statSync(output).size / 1048576).toFixed(1);
      console.log(`  video  ${path.basename(output)}  (${graphic.seconds}s, ${mb}MB)`);
    }

    if (opts.loops) {
      const loopId = opts.vertical ? "CubeLoopVertical" : `CubeLoop-${graphic.id}`;
      const loop = await selectComposition({ serveUrl, id: loopId, inputProps });
      const output = `${base}-loop${opts.alpha ? ".mov" : ".mp4"}`;
      await renderMedia({
        composition: loop,
        serveUrl,
        inputProps,
        ...(opts.alpha
          ? { codec: "prores" as const, proResProfile: "4444" as const, pixelFormat: "yuva444p10le" as const }
          : { codec: "h264" as const, crf: 18, pixelFormat: "yuv420p" as const }),
        imageFormat: opts.alpha ? "png" : "jpeg",
        concurrency: 8,
        timeoutInMilliseconds: 180000,
        outputLocation: output,
      });
      const mb = (statSync(output).size / 1048576).toFixed(1);
      console.log(`  loop   ${path.basename(output)}  (${LOOP_SECONDS}s seamless, ${mb}MB)`);
    }
  }

  if (opts.reel) {
    const compositionId = opts.vertical ? "CubeReelVertical" : "CubeReel";
    const composition = await selectComposition({ serveUrl, id: compositionId, inputProps: {} });
    const output = path.join(OUT_DIR, `cube-reel${suffix}.mp4`);
    await renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      crf: 20,
      pixelFormat: "yuv420p",
      concurrency: 8,
      timeoutInMilliseconds: 600000,
      outputLocation: output,
    });
    const mb = (statSync(output).size / 1048576).toFixed(1);
    console.log(`  reel   ${path.basename(output)}  (${(reelFrames() / 30).toFixed(0)}s, ${mb}MB)`);
  }

  console.log("done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
