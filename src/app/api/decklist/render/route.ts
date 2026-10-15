// Server-side still render for the decklist web tool: PlateProps in, the
// 1920×1080 PNG out — through the same @remotion/bundler + renderStill path
// as scripts/decks/render.ts, so the download is pixel-identical to every
// other TES render rather than a browser screenshot.
//
// The webpack bundle is the expensive step (tens of seconds), so it is built
// once per process and kept on globalThis to survive dev-server hot reloads.
// Renders are serialised through a promise chain — two headless-Chrome
// renders racing each other helps nobody on a local box. Both mechanisms are
// shared with the job pipelines via src/lib/remotion-render.ts.
import { mkdirSync, writeFileSync } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { bundleFresh, enqueueRender } from "@/lib/remotion-render";

export const dynamic = "force-dynamic";

const PlateCardSchema = z.object({
  name: z.string(),
  qty: z.number().int().min(0),
  energy: z.number().nullable(),
  type: z.string().nullable(),
  domains: z.array(z.string()),
  art: z.string().nullable(),
});

const PlatePropsSchema = z.object({
  legend: PlateCardSchema.nullable(),
  champion: PlateCardSchema.nullable(),
  battlefields: z.array(PlateCardSchema).max(10),
  runes: z.array(z.tuple([z.string(), z.number().int()])).max(10),
  main: z.array(PlateCardSchema).max(100),
  sideboard: z.array(PlateCardSchema).max(50),
  background: z.boolean(),
  showSideboard: z.boolean().default(true),
});

const OUT_DIR = path.join(process.cwd(), "out", "decklist");

export async function POST(request: Request) {
  const parsed = PlatePropsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const inputProps = parsed.data;

  // Named after the legend (its given name), the same way the plates are known.
  const given = inputProps.legend?.name.split(",")[0] ?? "decklist";
  const slug =
    (given.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "decklist") +
    (inputProps.background ? "" : "-transparent");

  const run = async () => {
    const serveUrl = await bundleFresh();
    const { renderStill, selectComposition } = await import("@remotion/renderer");
    const composition = await selectComposition({ serveUrl, id: "DecklistPlate", inputProps });
    const output = path.join(OUT_DIR, `${slug}-${Date.now()}.png`);
    mkdirSync(OUT_DIR, { recursive: true });
    const { buffer } = await renderStill({
      composition,
      serveUrl,
      inputProps,
      imageFormat: "png",
      frame: 0,
      output: null, // null → the PNG comes back as a buffer we both save and send
      timeoutInMilliseconds: 120000,
    });
    if (!buffer) throw new Error("renderStill returned no buffer");
    writeFileSync(output, buffer);
    return { buffer, output };
  };

  try {
    // Chain onto whatever render is in flight; a failure there must not block us.
    const { buffer, output } = await enqueueRender(run);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="${slug}-1920x1080.png"`,
        "X-Output-Path": path.relative(process.cwd(), output),
      },
    });
  } catch (err) {
    console.error("[decklist] render failed:", err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
