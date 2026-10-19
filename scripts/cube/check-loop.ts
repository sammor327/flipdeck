// Verify a loop is seamless: render frames around the loop point and confirm the
// last frame is a one-frame step from the first, not a jump.
//
//   npx tsx scripts/cube/check-loop.ts theme-grid
import { mkdirSync, rmSync } from "fs";
import path from "path";
import { LOOP_FRAMES } from "../../src/remotion/cube/CubeLoop";

const id = process.argv[2] ?? "theme-grid";
const OUT = path.join(process.cwd(), "out", "cube", "_loopcheck");

async function main() {
  const { bundle } = await import("@remotion/bundler");
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  mkdirSync(OUT, { recursive: true });
  const serveUrl = await bundle({ entryPoint: path.join(process.cwd(), "src", "remotion", "index.ts") });
  // bundle() copies ALL of public/ (12 GB by Oct 2026) into %TEMP% and never
  // removes it; a batch of renders filled C: to 0 bytes on 2026-10-15
  process.on("exit", () => rmSync(serveUrl, { recursive: true, force: true }));
  const inputProps = { id };
  const composition = await selectComposition({ serveUrl, id: `CubeLoop-${id}`, inputProps });
  console.log(`${id}: ${composition.durationInFrames} frames @ ${composition.fps}fps`);
  for (const frame of [0, 1, Math.floor(LOOP_FRAMES / 2), LOOP_FRAMES - 1]) {
    await renderStill({ composition, serveUrl, inputProps, imageFormat: "png", frame, output: path.join(OUT, `${id}-f${frame}.png`) });
    console.log(`  frame ${frame}`);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
