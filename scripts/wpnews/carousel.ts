// Render the August 2026 news Instagram carousel.
//
//   npx tsx scripts/wpnews/carousel.ts                 # the posting set
//   npx tsx scripts/wpnews/carousel.ts --transparent   # true-alpha slides
//   npx tsx scripts/wpnews/carousel.ts --only=cover,packs
//
// Output follows the First 40 convention so the batch folders look the same:
//   out/news-carousel/aug-2026/              01-cover.png … 10-outro.png
//   out/news-carousel-transparent/aug-2026/  same slides, alpha
import { mkdirSync, readdirSync, rmSync, statSync, unlinkSync } from "fs";
import path from "path";
import { SLIDES, slideFilename, type SlideId } from "../../src/remotion/wpnews/carousel/slides";

const SLUG = "aug-2026";
const ENTRY = path.join(process.cwd(), "src", "remotion", "index.ts");

/**
 * Clear only the top-level PNGs this script writes, never the directory.
 *
 * An earlier version of the First 40 renderer used rmSync(dir, {recursive:true})
 * and destroyed a sub-folder of hand-made PSDs someone had left next to the
 * output. Output directories are shared space.
 */
function clearSlides(dir: string) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (name.toLowerCase().endsWith(".png") && statSync(full).isFile()) unlinkSync(full);
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const transparent = argv.includes("--transparent");
  const onlyArg = argv.find((a) => a.startsWith("--only="));
  const only = onlyArg ? new Set(onlyArg.slice("--only=".length).split(",").map((s) => s.trim()) as SlideId[]) : null;

  if (only) {
    const unknown = [...only].filter((id) => !SLIDES.some((s) => s.id === id));
    if (unknown.length) throw new Error(`unknown slide(s): ${unknown.join(", ")}`);
  }
  const targets = SLIDES.filter((s) => !only || only.has(s.id));

  const outDir = path.join(
    process.cwd(),
    "out",
    transparent ? "news-carousel-transparent" : "news-carousel",
    SLUG,
  );
  mkdirSync(outDir, { recursive: true });
  // A full run replaces the set; a partial run leaves the others in place.
  if (!only) clearSlides(outDir);

  const { bundle } = await import("@remotion/bundler");
  const { renderStill, selectComposition } = await import("@remotion/renderer");

  console.log("bundling…");
  const serveUrl = await bundle({ entryPoint: ENTRY });
  // bundle() copies ALL of public/ (12 GB by Oct 2026) into %TEMP% and never
  // removes it; a batch of renders filled C: to 0 bytes on 2026-10-15
  process.on("exit", () => rmSync(serveUrl, { recursive: true, force: true }));
  console.log(`${targets.length} slide(s) → ${path.relative(process.cwd(), outDir)}`);

  for (const slide of targets) {
    const inputProps = { id: slide.id, transparent };
    const composition = await selectComposition({ serveUrl, id: "NewsCarouselSlide", inputProps });
    const name = `${slideFilename(slide)}.png`;
    await renderStill({
      composition,
      serveUrl,
      inputProps,
      imageFormat: "png",
      frame: 0,
      output: path.join(outDir, name),
    });
    console.log(`  ${name}`);
  }

  console.log("done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
