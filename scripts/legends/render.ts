// Batch-render the legend backdrop plates: one 1920x1080 PNG per legend.
//
//   npx tsx scripts/legends/render.ts                     # every legend
//   npx tsx scripts/legends/render.ts --only=akali-rogue-assassin,zed-master-of-shadows
//
// Plates are deterministic: the arrangement is seeded from the slug and the
// colour is sampled from the vendored card, so re-running this overwrites each
// PNG with a byte-identical one unless the art or the component changed. That is
// what makes `--only` safe to use for spot fixes.
import { mkdirSync, rmSync, statSync } from "fs";
import path from "path";
import { LEGENDS } from "../../src/remotion/legends/legends.generated";

const OUT_DIR = path.join(process.cwd(), "out", "legends");
const ENTRY = path.join(process.cwd(), "src", "remotion", "index.ts");

function parseOnly(argv: string[]): Set<string> | null {
  const arg = argv.find((a) => a.startsWith("--only="));
  if (!arg) return null;
  return new Set(arg.slice("--only=".length).split(",").map((s) => s.trim()).filter(Boolean));
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const only = parseOnly(argv);

  if (only) {
    const unknown = [...only].filter((s) => !LEGENDS.some((l) => l.slug === s));
    if (unknown.length) throw new Error(`unknown legend slug(s): ${unknown.join(", ")}`);
  }
  const targets = LEGENDS.filter((l) => !only || only.has(l.slug));

  const { bundle } = await import("@remotion/bundler");
  const { renderStill, selectComposition } = await import("@remotion/renderer");

  mkdirSync(OUT_DIR, { recursive: true });
  console.log("bundling…");
  const serveUrl = await bundle({ entryPoint: ENTRY });
  // bundle() copies ALL of public/ (12 GB by Oct 2026) into %TEMP% and never
  // removes it; a batch of renders filled C: to 0 bytes on 2026-10-15
  process.on("exit", () => rmSync(serveUrl, { recursive: true, force: true }));
  console.log(`${targets.length} plate(s) → ${path.relative(process.cwd(), OUT_DIR)}`);

  for (const legend of targets) {
    const inputProps = { slug: legend.slug };
    const composition = await selectComposition({ serveUrl, id: "LegendBackdrop", inputProps });
    const output = path.join(OUT_DIR, `${legend.slug}.png`);
    await renderStill({
      composition,
      serveUrl,
      inputProps,
      imageFormat: "png",
      output,
      timeoutInMilliseconds: 120000,
    });
    const kb = (statSync(output).size / 1024).toFixed(0);
    const src = legend.file ? "sampled" : "domain-only";
    console.log(`  ${legend.slug.padEnd(34)} ${legend.domains.join("/").padEnd(12)} ${kb.padStart(5)}KB  ${src}`);
  }

  console.log("done");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
