// Batch-render the Promising Future graphics set. The primary deliverable is a
// transparent PNG per graphic — overlays for the edit, article images, pinned
// comments — so stills render with no background by default.
//
//   npx tsx scripts/pfuture/render.ts                  # transparent PNGs
//   npx tsx scripts/pfuture/render.ts --bg             # PNGs on the brand plates
//   npx tsx scripts/pfuture/render.ts --videos         # background MP4s too
//   npx tsx scripts/pfuture/render.ts --videos --alpha # ProRes 4444, no background
//   npx tsx scripts/pfuture/render.ts --vertical       # 1080x1920 cut instead
//   npx tsx scripts/pfuture/render.ts --only=tldr,faq
//
// Stills sample each graphic's settled frame (see settledFrame in timeline.ts),
// so the PNG is the graphic with every element landed and nothing mid-fade.
import { mkdirSync, rmSync, statSync } from "fs";
import path from "path";
import { frames, GRAPHICS, settledFrame, type GraphicId } from "../../src/remotion/pfuture/timeline";

const OUT_DIR = path.join(process.cwd(), "out", "pfuture");
const ENTRY = path.join(process.cwd(), "src", "remotion", "index.ts");

interface Options {
  stills: boolean;
  videos: boolean;
  bg: boolean;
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
  return {
    // Bare invocation means the deliverable: transparent stills.
    stills: flags.has("--stills") || !flags.has("--videos"),
    videos: flags.has("--videos"),
    bg: flags.has("--bg"),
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
  console.log(`${targets.length} graphic(s) → ${path.relative(process.cwd(), OUT_DIR)}`);

  for (const graphic of targets) {
    const compositionId = opts.vertical ? "PFGraphicVertical" : `PF-${graphic.id}`;

    if (opts.stills) {
      const inputProps = { id: graphic.id, transparent: !opts.bg };
      const composition = await selectComposition({ serveUrl, id: compositionId, inputProps });
      await renderStill({
        composition,
        serveUrl,
        inputProps,
        imageFormat: "png",
        frame: settledFrame(graphic),
        output: path.join(OUT_DIR, `${graphic.id}${suffix}${opts.bg ? "-bg" : ""}.png`),
      });
      console.log(`  still  ${graphic.id}${suffix}${opts.bg ? "-bg" : ""}.png  (frame ${settledFrame(graphic)}/${frames(graphic)})`);
    }

    if (opts.videos) {
      const inputProps = { id: graphic.id, transparent: opts.alpha };
      const composition = await selectComposition({ serveUrl, id: compositionId, inputProps });
      const output = path.join(OUT_DIR, `${graphic.id}${suffix}${opts.alpha ? ".mov" : ".mp4"}`);
      await renderMedia({
        composition,
        serveUrl,
        inputProps,
        // ProRes 4444 + yuva444p10le is the combination that actually carries
        // an alpha channel into an NLE; H.264 has nowhere to put one.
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

  console.log("done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
