import { describe, expect, it } from "vitest";
import { aggregatePlayScores, normalizeCardKey, normalizeRegistryId, type TopCardRow } from "./riftRegistry";

describe("card key normalization", () => {
  it("normalizes FlipDeck set+number to SETCODE-NUM (suffix and zero-padding removed)", () => {
    expect(normalizeCardKey("ogn", "197a")).toBe("OGN-197");
    expect(normalizeCardKey("OGN", "081")).toBe("OGN-81");
    expect(normalizeCardKey("SFD", "21")).toBe("SFD-21");
  });

  it("normalizes a Registry CardID to the same key space", () => {
    expect(normalizeRegistryId("OGN-197")).toBe("OGN-197");
    expect(normalizeRegistryId("OGN-081")).toBe("OGN-81"); // matches the padded FlipDeck side
    expect(normalizeRegistryId("OGN-197a")).toBe("OGN-197");
    expect(normalizeRegistryId("garbage")).toBeNull();
  });

  it("gives an alternate-art printing the same key as its standard print", () => {
    expect(normalizeCardKey("OGN", "197a")).toBe(normalizeCardKey("OGN", "197"));
  });
});

describe("aggregatePlayScores", () => {
  const row = (id: string, pct: string, pid?: number): TopCardRow => ({
    CardID: id,
    CardName: id,
    PercentOfField: pct,
    ImageURL: pid ? `https://x/product/${pid}_200w.jpg` : undefined,
  });

  it("averages share-of-field across ALL events (absent counts as 0)", () => {
    const scores = aggregatePlayScores([
      [row("OGN-45", "30%")],
      [row("OGN-45", "36%")],
      [row("OGN-45", "0%")], // absent-equivalent
    ]).scores;
    // (0.30 + 0.36 + 0) / 3
    expect(scores.get("OGN-45")).toBeCloseTo(0.22, 5);
  });

  it("dilutes a single-event spike vs a consistent staple", () => {
    const { scores } = aggregatePlayScores([
      [row("STAPLE-1", "20%"), row("SPIKE-1", "40%")],
      [row("STAPLE-1", "22%")],
      [row("STAPLE-1", "18%")],
    ]);
    // staple mean = .20 → over 3 events; spike appeared once → .40/3 = .133
    expect(scores.get("STAPLE-1")).toBeGreaterThan(scores.get("SPIKE-1")!);
  });

  it("collects productIds from ImageURLs", () => {
    const { playedProductIds } = aggregatePlayScores([[row("OGN-1", "10%", 652961), row("OGN-2", "5%")]]);
    expect(playedProductIds.has(652961)).toBe(true);
    expect(playedProductIds.size).toBe(1);
  });
});
