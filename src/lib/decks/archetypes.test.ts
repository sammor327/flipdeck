import { describe, expect, it } from "vitest";
import {
  buildArchetypes,
  cardFrequencies,
  classify,
  CONVERSION_PRIOR,
  fieldWinRate,
  parseRecord,
  scoreSlate,
  shortLegend,
  winRateEdge,
  type ArchetypeStats,
} from "./archetypes";
import type { DeckRow, EventData, ResultRow } from "./registry";

function deck(playerId: number, legend: string, main: string[], battlefields: string[] = ["Hall"]): DeckRow {
  return {
    player_id: playerId,
    player_name: `P${playerId}`,
    deck_name: legend,
    legend,
    champion: `${shortLegend(legend)}, Hero`,
    domain: ["Body", "Order"],
    battlefields,
    main_size: main.length,
    side_size: 0,
    valid: "valid",
    sections: [{ section: "main", cards: main.map((card) => ({ card, qty: 3 })) }],
  };
}

function result(playerId: number, rank: number | null, record: string | null, legend: string): ResultRow {
  return {
    rank,
    player_id: playerId,
    player_name: `P${playerId}`,
    tag: null,
    record,
    match_points: null,
    match_win_pct: null,
    legend,
    deck_name: legend,
    status: "valid",
  };
}

function event(id: string, date: string, rows: { id: number; legend: string; rank: number | null; rec: string }[]): EventData {
  return {
    meta: { id, name: id, start_date: date, total_players: rows.length, set_format: "Unleashed" },
    results: rows.map((r) => result(r.id, r.rank, r.rec, r.legend)),
    decks: rows.map((r) => deck(r.id, r.legend, ["Core A", "Core B", r.id % 2 === 0 ? "Flex X" : "Flex Y"])),
  };
}

describe("parseRecord", () => {
  it("reads wins/losses/draws", () => {
    expect(parseRecord("14-1-1")).toEqual({ w: 14, l: 1, d: 1 });
    expect(parseRecord("6-2")).toEqual({ w: 6, l: 2, d: 0 });
  });

  it("returns null for missing or garbled records", () => {
    expect(parseRecord(null)).toBeNull();
    expect(parseRecord("dropped")).toBeNull();
  });
});

describe("shortLegend", () => {
  it("keeps the name a player would say out loud", () => {
    expect(shortLegend("Diana, Scorn of the Moon")).toBe("Diana");
    expect(shortLegend("Master Yi, Wuju Bladesman")).toBe("Master Yi");
  });
});

describe("cardFrequencies", () => {
  it("reports the share of lists running a card and its average count", () => {
    const decks = [
      deck(1, "L", ["A", "B"]),
      deck(2, "L", ["A"]),
      deck(3, "L", ["A", "B"]),
    ];
    const freq = cardFrequencies(decks);
    expect(freq.find((f) => f.card === "A")).toMatchObject({ play: 1, avgQty: 3 });
    expect(freq.find((f) => f.card === "B")?.play).toBeCloseTo(2 / 3);
  });
});

describe("buildArchetypes", () => {
  const rows = [
    ...Array.from({ length: 20 }, (_, i) => ({ id: i + 1, legend: "Alpha, One", rank: i + 1, rec: "5-2-0" })),
    ...Array.from({ length: 20 }, (_, i) => ({ id: 100 + i, legend: "Beta, Two", rank: 200 + i, rec: "2-5-0" })),
  ];
  const events = [event("E2", "2026-06-20", rows), event("E1", "2026-05-20", rows)];

  it("groups pilots by legend and computes win rate from records", () => {
    const stats = buildArchetypes(events);
    const alpha = stats.find((a) => a.legend === "Alpha, One") as ArchetypeStats;
    expect(alpha.pilots).toBe(40);
    expect(alpha.share).toBeCloseTo(0.5);
    expect(alpha.winRate).toBeCloseTo(5 / 7);
    expect(alpha.bestRank).toBe(1);
  });

  it("shrinks the conversion index toward 1 rather than reporting a raw ratio", () => {
    const stats = buildArchetypes(events);
    const alpha = stats.find((a) => a.legend === "Alpha, One") as ArchetypeStats;
    // Alpha takes every converting slot; a raw ratio would be 2.0×.
    const raw = alpha.converted / alpha.expectedConverted;
    expect(raw).toBeCloseTo(2);
    expect(alpha.conversionIndex).toBeLessThan(raw);
    expect(alpha.conversionIndex).toBeCloseTo(
      (alpha.converted + CONVERSION_PRIOR) / (alpha.expectedConverted + CONVERSION_PRIOR)
    );
  });

  it("separates core cards from flex slots", () => {
    const stats = buildArchetypes(events);
    const alpha = stats.find((a) => a.legend === "Alpha, One") as ArchetypeStats;
    expect(alpha.core.map((c) => c.card)).toEqual(["Core A", "Core B"]);
    expect(alpha.flex.map((c) => c.card).sort()).toEqual(["Flex X", "Flex Y"]);
  });

  it("reads trend as the newest event's share against the earlier ones", () => {
    const surging = [
      event("E2", "2026-06-20", [
        ...Array.from({ length: 30 }, (_, i) => ({ id: i + 1, legend: "Alpha, One", rank: i + 1, rec: "5-2-0" })),
        ...Array.from({ length: 10 }, (_, i) => ({ id: 100 + i, legend: "Beta, Two", rank: 50 + i, rec: "3-3-0" })),
      ]),
      event("E1", "2026-05-20", [
        ...Array.from({ length: 10 }, (_, i) => ({ id: i + 1, legend: "Alpha, One", rank: i + 1, rec: "5-2-0" })),
        ...Array.from({ length: 30 }, (_, i) => ({ id: 100 + i, legend: "Beta, Two", rank: 50 + i, rec: "3-3-0" })),
      ]),
    ];
    const stats = buildArchetypes(surging);
    expect(stats.find((a) => a.legend === "Alpha, One")?.trend).toBeCloseTo(0.5);
    expect(stats.find((a) => a.legend === "Beta, Two")?.trend).toBeCloseTo(-0.5);
  });

  it("drops invalid decklist submissions", () => {
    const withInvalid: EventData = {
      ...events[0],
      decks: [{ ...events[0].decks[0], valid: "invalid" }, ...events[0].decks.slice(1)],
    };
    const stats = buildArchetypes([withInvalid]);
    expect(stats.reduce((t, a) => t + a.pilots, 0)).toBe(events[0].decks.length - 1);
  });
});

function stub(over: Partial<ArchetypeStats>): ArchetypeStats {
  return {
    legend: "X, Y",
    short: "X",
    champion: null,
    domains: [],
    pilots: 200,
    share: 0.05,
    winRate: 0.5,
    matches: 1400,
    converted: 10,
    expectedConverted: 10,
    conversionIndex: 1,
    bestRank: 5,
    trend: 0,
    latestShare: 0.05,
    core: [],
    flex: [],
    battlefields: [],
    bestList: null,
    ...over,
  };
}

describe("winRateEdge", () => {
  it("damps the edge when few matches back it", () => {
    const thin = winRateEdge(stub({ winRate: 0.6, matches: 30 }), 0.5);
    const thick = winRateEdge(stub({ winRate: 0.6, matches: 3000 }), 0.5);
    expect(thin).toBeLessThan(thick);
    expect(thick).toBeGreaterThan(0.09);
  });
});

describe("classify", () => {
  it("calls a popular under-converting deck a trap", () => {
    expect(classify(stub({ share: 0.08, conversionIndex: 0.6, winRate: 0.47 }), 0.5)).toBe("trap");
  });

  it("calls a small over-converting deck a sleeper", () => {
    expect(classify(stub({ share: 0.03, conversionIndex: 1.6, winRate: 0.57 }), 0.5)).toBe("sleeper");
  });

  it("prefers riser over dominant when the deck actually moved", () => {
    const surging = stub({ share: 0.08, conversionIndex: 1.4, winRate: 0.57, trend: 0.04, latestShare: 0.1 });
    expect(classify(surging, 0.5)).toBe("riser");
    expect(classify({ ...surging, trend: 0 }, 0.5)).toBe("dominant");
  });
});

describe("scoreSlate", () => {
  it("floors out archetypes too thin to support a claim", () => {
    const slate = scoreSlate([stub({ legend: "Big, One", share: 0.08 }), stub({ legend: "Thin, Two", pilots: 5, share: 0.001 })]);
    expect(slate.map((a) => a.legend)).toEqual(["Big, One"]);
  });

  it("scores a bad popular deck above an equally bad fringe deck", () => {
    const [first] = scoreSlate([
      stub({ legend: "Popular, Bad", share: 0.09, pilots: 560, winRate: 0.44, conversionIndex: 0.5 }),
      stub({ legend: "Fringe, Bad", share: 0.016, pilots: 100, winRate: 0.44, conversionIndex: 0.5 }),
    ]);
    expect(first.legend).toBe("Popular, Bad");
  });

  it("attaches a hook naming the deck", () => {
    const [entry] = scoreSlate([stub({ legend: "Diana, Scorn of the Moon", short: "Diana", share: 0.08, winRate: 0.58 })]);
    expect(entry.hook).toContain("Diana");
  });
});

describe("fieldWinRate", () => {
  it("weights each archetype by the matches it played", () => {
    const baseline = fieldWinRate([
      stub({ winRate: 0.6, matches: 900 }),
      stub({ winRate: 0.4, matches: 100 }),
    ]);
    expect(baseline).toBeCloseTo(0.58);
  });
});
