import { describe, expect, it } from "vitest";
import { checkLegality, parseDecklist, serializeDecklist } from "./parse";

const DIANA = `Legend: Diana, Scorn of the Moon
Champion: Diana, Lunari

Battlefields:
Rockfall Path
Veiled Temple
Abandoned Hall

Runes:
7 Chaos
5 Mind

Main:
3 Stupefy
3 Ravenbloom Student
3 Ride the Wind
3 Stacked Deck
3 Tideturner
3 Hwei, Brooding Painter
3 Moonfall
3 Patched Porobot
3 Temporal Breach
3 Swain, Visionary
2 Gust
2 Morbid Return
2 Fizz, Trickster
2 Star-Crossed
1 Eclipse

Sideboard:
2 Abandon
2 Kha'Zix, Mutating Horror
2 Ravenbloom Prefect
1 Decree of Insight
1 Vex, Apathetic
`;

describe("parseDecklist", () => {
  it("reads the canonical form", () => {
    const deck = parseDecklist(DIANA);
    expect(deck.legend).toBe("Diana, Scorn of the Moon");
    expect(deck.champion).toBe("Diana, Lunari");
    expect(deck.battlefields).toEqual(["Rockfall Path", "Veiled Temple", "Abandoned Hall"]);
    expect(deck.runes).toEqual([
      ["Chaos", 7],
      ["Mind", 5],
    ]);
    expect(deck.main).toHaveLength(15);
    expect(deck.main[0]).toEqual({ name: "Stupefy", qty: 3 });
    expect(deck.sideboard).toHaveLength(5);
    expect(deck.warnings).toEqual([]);
  });

  it("round-trips through serialize", () => {
    const deck = parseDecklist(DIANA);
    const again = parseDecklist(serializeDecklist(deck));
    expect(again).toEqual(deck);
  });

  it("tolerates messy quantity syntax, bullets and casing", () => {
    const deck = parseDecklist(
      [
        "LEGEND",
        "Diana, Scorn of the Moon",
        "MAIN DECK (40)",
        "- 3x Stupefy",
        "• Moonfall x2",
        "x2 Gust",
        "Eclipse",
      ].join("\n")
    );
    expect(deck.legend).toBe("Diana, Scorn of the Moon");
    expect(deck.main).toEqual([
      { name: "Stupefy", qty: 3 },
      { name: "Moonfall", qty: 2 },
      { name: "Gust", qty: 2 },
      { name: "Eclipse", qty: 1 },
    ]);
  });

  it("defaults headerless lines to the main deck", () => {
    const deck = parseDecklist("3 Stupefy\n2 Gust");
    expect(deck.main).toEqual([
      { name: "Stupefy", qty: 3 },
      { name: "Gust", qty: 2 },
    ]);
  });

  it("merges duplicates with a warning and keeps the first legend", () => {
    const deck = parseDecklist("Legend: A\nLegend: B\nMain:\n2 Gust\n1 Gust");
    expect(deck.legend).toBe("A");
    expect(deck.main).toEqual([{ name: "Gust", qty: 3 }]);
    expect(deck.warnings).toHaveLength(2);
  });

  it("keeps commas inside card names out of the header split", () => {
    const deck = parseDecklist("Main:\n3 Hwei, Brooding Painter");
    expect(deck.main).toEqual([{ name: "Hwei, Brooding Painter", qty: 3 }]);
  });

  it("drops the redundant Rune suffix that spreadsheet exports write", () => {
    const deck = parseDecklist("Runes:\n6 Mind Rune\n6 Order Rune");
    expect(deck.runes).toEqual([
      ["Mind", 6],
      ["Order", 6],
    ]);
  });

  it("skips annotation lines that ride along in exports", () => {
    const deck = parseDecklist(
      ["Main:", "3 Stupefy", "NOTE: share code 9M9C6S", "Deck name: 派克", "[8 of 10 tiles visible]"].join("\n")
    );
    expect(deck.main).toEqual([{ name: "Stupefy", qty: 3 }]);
  });
});

describe("checkLegality", () => {
  it("passes the Diana list clean", () => {
    // 39 main + the champion = 40, 12 runes, 3 battlefields.
    expect(checkLegality(parseDecklist(DIANA))).toEqual([]);
  });

  it("flags size, copy, rune and battlefield problems", () => {
    const deck = parseDecklist(
      ["Champion: X", "Battlefields:", "A", "B", "Runes:", "7 Chaos", "6 Lava", "Main:", "4 Gust"].join("\n")
    );
    const warnings = checkLegality(deck);
    expect(warnings.some((w) => w.includes("5 cards"))).toBe(true);
    expect(warnings.some((w) => w.includes('4× "Gust"'))).toBe(true);
    expect(warnings.some((w) => w.includes("Rune pool is 13"))).toBe(true);
    expect(warnings.some((w) => w.includes('"Lava" is not a rune domain'))).toBe(true);
    expect(warnings.some((w) => w.includes("2 battlefields"))).toBe(true);
  });

  it("counts the champion toward its own copy limit", () => {
    const deck = parseDecklist("Champion: Gust\nMain:\n3 Gust");
    expect(checkLegality(deck).some((w) => w.includes('4× "Gust"'))).toBe(true);
  });
});
