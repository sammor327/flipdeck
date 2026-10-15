import { describe, expect, it } from "vitest";
import { decksFromCsv, parseCsv } from "./csv";

describe("parseCsv", () => {
  it("handles quoted fields with commas, escaped quotes and CRLF", () => {
    const rows = parseCsv('a,"b, c","say ""hi"""\r\nd,,f\n');
    expect(rows).toEqual([
      ["a", "b, c", 'say "hi"'],
      ["d", "", "f"],
    ]);
  });

  it("strips a leading BOM", () => {
    expect(parseCsv("﻿x,y")).toEqual([["x", "y"]]);
  });
});

describe("decksFromCsv", () => {
  // The control panel sheet's shape: decks are COLUMNS, list lines are rows.
  const SHEET = [
    ",,",
    "Deck Name,Viktor,,Anu Diana",
    "Event Name,Vegas,,Internal",
    "Player Name,Viktor,,Anu",
    "Deck Info,Legend:,,Legend:",
    ',"1 Viktor, Herald of the Arcane",,"1 Diana, Scorn of the Moon"',
    ",MainDeck:,,MainDeck:",
    ",3 Stupefy,,3 Moonfall",
    ",Runes:,,",
    ",6 Mind Rune,,",
  ].join("\n");

  it("extracts one deck per named column, skipping empty columns", () => {
    const decks = decksFromCsv(SHEET);
    expect(decks.map((d) => d.name)).toEqual(["Viktor", "Anu Diana"]);
    expect(decks[0].event).toBe("Vegas");
    expect(decks[0].player).toBe("Viktor");
    expect(decks[0].list).toBe(
      ["Legend:", "1 Viktor, Herald of the Arcane", "MainDeck:", "3 Stupefy", "Runes:", "6 Mind Rune"].join("\n")
    );
    expect(decks[1].list).toContain("3 Moonfall");
  });

  it("refuses a CSV without the sheet's label rows", () => {
    expect(() => decksFromCsv("a,b\nc,d")).toThrow(/Deck Name/);
  });
});
