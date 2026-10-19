// Batch-render the 2v2 graphics set: an MP4 per graphic for the edit, a PNG
// per graphic for stills (thumbnails, community posts, the pinned comment),
// and optionally alpha-channel ProRes for graphics you want keyed over footage.
//
//   npx tsx scripts/twos/render.ts                  # landscape MP4s + PNGs
//   npx tsx scripts/twos/render.ts --stills         # PNGs only (fast)
//   npx tsx scripts/twos/render.ts --videos         # MP4s only
//   npx tsx scripts/twos/render.ts --reel           # the stitched reel too
//   npx tsx scripts/twos/render.ts --vertical       # 1080x1920 cut instead
//   npx tsx scripts/twos/render.ts --alpha          # ProRes 4444, no background
//   npx tsx scripts/twos/render.ts --only=turn-order,setup
//
// Stills sample each graphic's settled frame (see settledFrame in timeline.ts),
// so the PNG is the graphic with every element landed and nothing mid-fade.
import { mkdirSync, rmSync, statSync } from "fs";
import path from "path";
import { GRAPHICS, frames, settledFrame, reelFrames, type GraphicId } from "../../src/remotion/twos/timeline";

const OUT_DIR = path.join(process.cwd(), "out", "twos");
const ENTRY = path.join(process.cwd(), "src", "remotion", "index.ts");

interface Options {
  stills: boolean;
  videos: boolean;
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

  // Bare invocation means "everything for the edit": both stills and videos.
  const stills = flags.has("--stills") || !flags.has("--videos");
  const videos = flags.has("--videos") || !flags.has("--stills");
  return {
    stills,
    videos,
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
    const compositionId = opts.vertical ? "TwosGraphicVertical" : `Twos-${graphic.id}`;
    const inputProps = { id: graphic.id, transparent: opts.alpha };
    const composition = await selectComposition({ serveUrl, id: compositionId, inputProps });
    const base = path.join(OUT_DIR, `${graphic.id}${suffix}`);

    if (opts.stills) {
      await renderStill({
        composition,
        serveUrl,
        inputProps,
        imageFormat: "png",
        frame: settledFrame(graphic),
        output: `${base}.png`,
      });
      console.log(`  still  ${graphic.id}${suffix}.png  (frame ${settledFrame(graphic)}/${frames(graphic)})`);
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
  }

  if (opts.reel) {
    const compositionId = opts.vertical ? "TwosReelVertical" : "TwosReel";
    const composition = await selectComposition({ serveUrl, id: compositionId, inputProps: {} });
    const output = path.join(OUT_DIR, `2v2-reel${suffix}.mp4`);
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
