// Render the Pre-Rift rebuild layout mocks:
//   npx tsx scripts/prerift/mocks.ts <publicDir>
// publicDir holds only the assets the mocks use. Bundling flipdeck's full public/ copies 12 GB into
// %TEMP% per run, and those bundles are never cleaned up (35 of them filled C: on 2026-10-15), so
// this bundles a slim folder and deletes its own bundle when done.
import { mkdirSync, rmSync } from "fs";
import path from "path";

const OUT = path.join(process.cwd(), "out", "prerift-mocks");
const ENTRY = path.join(process.cwd(), "src", "remotion", "index.ts");
// name -> props. The rail on the TES arrow plates (Sam, 2026-10-15: "rail but with the black and green
// arrows background instead of the blue riftbound").
const SHOTS: Record<string, Record<string, string>> = {
  "rail-tes-left-commons": { layout: "rail", moment: "commons", theme: "tes", plate: "review-plate.jpg" },
  "rail-tes-left-legend": { layout: "rail", moment: "legend", theme: "tes", plate: "review-plate.jpg" },
  "rail-tes-right-commons": { layout: "rail", moment: "commons", theme: "tes", plate: "GenericBG1.png" },
  "rail-tes-right-legend": { layout: "rail", moment: "legend", theme: "tes", plate: "GenericBG1.png" },
};

async function main() {
  const publicDir = process.argv[2];
  if (!publicDir) throw new Error("usage: mocks.ts <publicDir>");
  const { bundle } = await import("@remotion/bundler");
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  mkdirSync(OUT, { recursive: true });
  const serveUrl = await bundle({ entryPoint: ENTRY, publicDir: path.resolve(publicDir) });
  try {
    for (const [name, props] of Object.entries(SHOTS)) {
      const inputProps = { ...props };
      const composition = await selectComposition({ serveUrl, id: "PreRiftMock", inputProps });
      await renderStill({ composition, serveUrl, inputProps, imageFormat: "png", frame: 0, output: path.join(OUT, `${name}.png`) });
      console.log("  still", name);
    }
  } finally {
    rmSync(serveUrl, { recursive: true, force: true });
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
