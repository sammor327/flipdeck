import { describe, expect, it } from "vitest";
import type { ProviderQuote } from "./types";
import { DEDUPE_WINDOW_MS, isDuplicateQuote, quotesFromRow, tcgcsvProvider } from "./tcgcsv";

const NOW = new Date("2026-07-11T18:00:00Z");

function quote(price: number, ageMs: number, priceType: "market" | "low" = "market"): ProviderQuote {
  return {
    marketplace: "tcgplayer",
    condition: "NM",
    priceType,
    price,
    currency: "USD",
    capturedAt: new Date(NOW.getTime() - ageMs),
  };
}

describe("isDuplicateQuote", () => {
  it("drops an identical price observed within the dedupe window", () => {
    expect(isDuplicateQuote([quote(9.8, 60_000)], "market", 9.8, NOW)).toBe(true);
  });

  it("keeps a changed price, an aged-out duplicate, or a first observation", () => {
    expect(isDuplicateQuote([quote(9.8, 60_000)], "market", 9.81, NOW)).toBe(false);
    expect(isDuplicateQuote([quote(9.8, DEDUPE_WINDOW_MS + 1)], "market", 9.8, NOW)).toBe(false);
    expect(isDuplicateQuote([], "market", 9.8, NOW)).toBe(false);
    expect(isDuplicateQuote(undefined, "market", 9.8, NOW)).toBe(false);
  });

  it("compares per priceType and only against tcgplayer NM quotes", () => {
    // A matching LOW quote must not suppress a MARKET insert.
    expect(isDuplicateQuote([quote(9.8, 60_000, "low")], "market", 9.8, NOW)).toBe(false);
    const ebay: ProviderQuote = { ...quote(9.8, 60_000), marketplace: "ebay" };
    expect(isDuplicateQuote([ebay], "market", 9.8, NOW)).toBe(false);
  });

  it("uses the NEWEST previous quote, not any stale match", () => {
    // Newest says 9.9 → a 9.8 insert is a real change even though an older
    // 9.8 row exists within the window.
    const prev = [quote(9.8, 2 * 60_000), quote(9.9, 60_000)];
    expect(isDuplicateQuote(prev, "market", 9.8, NOW)).toBe(false);
  });
});

describe("quotesFromRow", () => {
  it("maps TCGplayer marketPrice to the 'market' quote that drives all headline numbers", () => {
    const quotes = quotesFromRow({ marketPrice: 94.21, lowPrice: 89.99 }, [], NOW);
    const market = quotes.find((q) => q.priceType === "market");
    const low = quotes.find((q) => q.priceType === "low");
    expect(market).toMatchObject({ marketplace: "tcgplayer", condition: "NM", price: 94.21, currency: "USD" });
    expect(low).toMatchObject({ price: 89.99 });
  });

  it("emits no market quote when TCGplayer has no marketPrice (never substitutes low)", () => {
    const quotes = quotesFromRow({ marketPrice: null, lowPrice: 5 }, [], NOW);
    expect(quotes.some((q) => q.priceType === "market")).toBe(false);
    expect(quotes.some((q) => q.priceType === "low" && q.price === 5)).toBe(true);
  });
});

describe("tcgcsvProvider", () => {
  it("only supports riftbound and skips cards without a tcgplayerId", async () => {
    expect(tcgcsvProvider.supports("riftbound")).toBe(true);
    expect(tcgcsvProvider.supports("mtg")).toBe(false);
    const quotes = await tcgcsvProvider.fetchQuotes({
      id: "c1",
      gameSlug: "riftbound",
      name: "X",
      setCode: "OGN",
      setName: "Origins",
      collectorNumber: "1",
      finish: "nonfoil",
      tcgplayerId: null,
    });
    expect(quotes).toEqual([]); // no network hit, no fabricated data
  });
});
