// Today's movers board as a 1080×1920 PNG, rendered synchronously — the image
// path is pure Node (resvg) and takes seconds, so no job queue involved.
// Identical output to `npm run social:preview`, never posts anywhere.

import { NextResponse } from "next/server";
import { assertGameSlug, renderMoversBoardPng } from "@/lib/social/board";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const url = new URL(request.url);
  const slugParam = url.searchParams.get("game") ?? process.env.SOCIAL_GAME ?? "riftbound";
  try {
    const gameSlug = assertGameSlug(slugParam);
    const now = new Date();
    const png = await renderMoversBoardPng(gameSlug, now);
    const stamp = now.toISOString().slice(0, 10);
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="${gameSlug}-movers-${stamp}.png"`,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
