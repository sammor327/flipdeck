// 90-day price history + cached stats for one card (the detail chart).

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const cardId = new URL(request.url).searchParams.get("cardId");
  if (!cardId) return NextResponse.json({ error: "cardId required" }, { status: 400 });

  const [card, stat, points] = await Promise.all([
    prisma.card.findUnique({ where: { id: cardId } }),
    prisma.marketStat.findUnique({ where: { cardId } }),
    prisma.pricePoint.findMany({
      where: {
        cardId,
        marketplace: "tcgplayer",
        condition: "NM",
        priceType: "market",
        capturedAt: { gte: new Date(Date.now() - 90 * 24 * 3600 * 1000) },
      },
      orderBy: { capturedAt: "asc" },
      select: { price: true, capturedAt: true },
    }),
  ]);
  if (!card) return NextResponse.json({ error: "not found" }, { status: 404 });

  return NextResponse.json({
    card: {
      cardId: card.id,
      name: card.name,
      setName: card.setName,
      setCode: card.setCode,
      collectorNumber: card.collectorNumber,
      rarity: card.rarity,
      finish: card.finish,
      imageUrl: card.imageUrl,
    },
    stat: stat
      ? {
          price: stat.currentPrice,
          delta24hPct: stat.delta24hPct,
          delta7dPct: stat.delta7dPct,
          delta30dPct: stat.delta30dPct,
          low90d: stat.low90d,
          high90d: stat.high90d,
          median90d: stat.median90d,
        }
      : null,
    series: points.map((p) => ({ t: p.capturedAt.getTime(), p: p.price })),
  });
}
