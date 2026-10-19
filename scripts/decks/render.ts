// Render deck pieces: the 9-slide carousel as PNGs and the 60-second explainer
// as an MP4, for every deck in pieces.generated.ts.
//
//   npm run decks:render                       # carousels + shorts for all
//   npm run decks:render -- --carousel         # slides only (fast)
//   npm run decks:render -- --short
//   npm run decks:render -- --only=master-yi
//
// Output: out/decks/<slug>/01-cover.png … 09-verdict.png and <slug>-60s.mp4.
// Slides are stills sampled at SETTLED_FRAME, past every rise-in.
import { mkdirSync, rmSync, statSync } from "fs";
import path from "path";
import { PIECES } from "../../src/remotion/decks/pieces.generated";
import { SETTLED_FRAME, SLIDES, shortFrames } from "../../src/remotion/decks/timeline";

const OUT_DIR = path.join(process.cwd(), "out", "decks");
const ENTRY = path.join(process.cwd(), "src", "remotion", "index.ts");

async function main() {
  const argv = process.argv.slice(2);
  const onlyArg = argv.find((a) => a.startsWith("--only="));
  const only = onlyArg ? new Set(onlyArg.slice("--only=".length).split(",").map((s) => s.trim())) : null;
  // Bare invocation means both.
  const wantCarousel = argv.includes("--carousel") || !argv.includes("--short");
  const wantShort = argv.includes("--short") || !argv.includes("--carousel");

  const targets = PIECES.filter((p) => !only || only.has(p.slug));
  if (targets.length === 0) throw new Error(`no built pieces match${only ? ` --only=${[...only].join(",")}` : ""}`);

  const { bundle } = await import("@remotion/bundler");
  const { renderMedia, renderStill, selectComposition } = await import("@remotion/renderer");

  console.log("bundling…");
  const serveUrl = await bundle({ entryPoint: ENTRY });
  // bundle() copies ALL of public/ (12 GB by Oct 2026) into %TEMP% and never
  // removes it; a batch of renders filled C: to 0 bytes on 2026-10-15
  process.on("exit", () => rmSync(serveUrl, { recursive: true, force: true }));
  console.log(`${targets.length} deck(s) → ${path.relative(process.cwd(), OUT_DIR)}`);

  for (const piece of targets) {
    const dir = path.join(OUT_DIR, piece.slug);
    mkdirSync(dir, { recursive: true });
    console.log(`\n${piece.name}${piece.difficulty ? ` (${piece.difficulty})` : ""}`);

    if (wantCarousel) {
      for (const [i, slide] of SLIDES.entries()) {
        const inputProps = { slug: piece.slug, slide };
        const composition = await selectComposition({ serveUrl, id: "DeckCarousel", inputProps });
        const file = path.join(dir, `${String(i + 1).padStart(2, "0")}-${slide}.png`);
        await renderStill({ composition, serveUrl, inputProps, imageFormat: "png", frame: SETTLED_FRAME, output: file });
        console.log(`  slide  ${path.basename(file)}`);
      }
    }

    if (wantShort) {
      const inputProps = { slug: piece.slug };
      const composition = await selectComposition({ serveUrl, id: "DeckShort", inputProps });
      const output = path.join(dir, `${piece.slug}-60s.mp4`);
      await renderMedia({
        composition,
        serveUrl,
        inputProps,
        codec: "h264",
        crf: 18,
        pixelFormat: "yuv420p",
        imageFormat: "jpeg",
        concurrency: 8,
        timeoutInMilliseconds: 240000,
        outputLocation: output,
      });
      const mb = (statSync(output).size / 1048576).toFixed(1);
      console.log(`  video  ${path.basename(output)}  (${(shortFrames() / 30).toFixed(0)}s, ${mb}MB)`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
