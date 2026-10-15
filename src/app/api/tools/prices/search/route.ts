// Riftbound card price search for the prices tool. Empty query returns the
// most valuable tracked cards; otherwise a name substring match. Sparklines
// ride along (15-day window, same shape the app pages use).

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sparkMap } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const game = url.searchParams.get("game") ?? "riftbound";

  const stats = await prisma.marketStat.findMany({
    where: {
      card: {
        game: { slug: game },
        ...(q ? { name: { contains: q } } : {}),
      },
    },
    include: { card: true },
    orderBy: { currentPrice: "desc" },
    take: 25,
  });

  const sparks = await sparkMap(stats.map((s) => s.cardId), 15);
  const rows = stats.map((s) => ({
    cardId: s.cardId,
    name: s.card.name,
    setName: s.card.setName,
    setCode: s.card.setCode,
    collectorNumber: s.card.collectorNumber,
    rarity: s.card.rarity,
    finish: s.card.finish,
    imageUrl: s.card.imageUrl,
    price: s.currentPrice,
    delta24hPct: s.delta24hPct,
    delta7dPct: s.delta7dPct,
    delta30dPct: s.delta30dPct,
    spark: sparks.get(s.cardId) ?? [],
  }));
  return NextResponse.json({ rows });
}
