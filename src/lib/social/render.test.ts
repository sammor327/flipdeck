import { describe, expect, it } from "vitest";
import type { DailyMover } from "./movers";
import { buildMoversSvg, CANVAS_H, CANVAS_W, truncateToWidth, wrapName } from "./render";

const NOW = new Date(2026, 6, 10);
const DAY = 24 * 3600 * 1000;
const T0 = new Date(2026, 6, 5, 12).getTime();

function mover(overrides: Partial<DailyMover> = {}): DailyMover {
  return {
    cardId: "c1",
    name: "Ahri, Nine-Tailed",
    setName: "Proving Grounds",
    setCode: "PVG",
    collectorNumber: "11",
    rarity: "Rare",
    finish: "nonfoil",
    category: "playable" as const,
    playScore: 0.1,
    price: 8.18,
    movePct: 6.79,
    series: [7.4, 7.6, 7.5, 7.9, 8.18].map((p, i) => ({ t: T0 + i * DAY, p })),
    imageUrl: null,
    ...overrides,
  };
}

describe("buildMoversSvg", () => {
  it("emits a 1080×1920 document with header, movers, and footer", () => {
    const svg = buildMoversSvg(
      [{ label: "TOP GAINERS", direction: "up" as const, movers: [mover(), mover({ cardId: "c2", name: "Ornn, Fire Below", movePct: -7.4 })] }],
      { gameSlug: "riftbound", now: NOW }
    );
    expect(svg).toContain(`width="${CANVAS_W}" height="${CANVAS_H}"`);
    expect(svg).toContain("RIFTBOUND");
    expect(svg).toContain("DAILY TOP MOVERS");
    expect(svg).toContain("Friday, July 10, 2026");
    expect(svg).toContain("Ahri, Nine-Tailed");
    expect(svg).toContain("Ornn, Fire Below");
    expect(svg).toContain("$8.18");
    // Direction carried by sign + drawn triangle (Aktiv Grotesk has no ▲/▼
    // glyphs; a missing glyph would serif-fallback the whole run in resvg).
    expect(svg).toContain(">+6.8%</text>");
    expect(svg).toContain(">−7.4%</text>");
    expect(svg).not.toContain("▲");
    expect(svg).not.toContain("▼");
  });

  it("escapes XML-hostile card names", () => {
    const svg = buildMoversSvg([{ label: "TOP GAINERS", direction: "up" as const, movers: [mover({ name: 'Cho\'Gath <& "Friends>' })] }], {
      gameSlug: "riftbound",
      now: NOW,
    });
    expect(svg).toContain("Cho&apos;Gath &lt;&amp; &quot;Friends&gt;");
    expect(svg).not.toContain('<& "');
  });

  it("caps each section at 6 rows and labels both sections", () => {
    const many = [1, 2, 3, 4, 5, 6, 7].map((i) => mover({ cardId: `g${i}`, name: `Gain ${i}`, series: [] }));
    const drops = [1, 2, 3, 4, 5, 6, 7].map((i) => mover({ cardId: `d${i}`, name: `Drop ${i}`, category: "collectable", movePct: -5, series: [] }));
    const svg = buildMoversSvg(
      [
        { label: "TOP GAINERS", direction: "up" as const, movers: many },
        { label: "TOP DROPS", direction: "down" as const, movers: drops },
      ],
      { gameSlug: "riftbound", now: NOW }
    );
    expect(svg).toContain("TOP GAINERS");
    expect(svg).toContain("TOP DROPS");
    expect(svg).toContain("Gain 6");
    expect(svg).not.toContain("Gain 7"); // capped at 6 per section
    expect(svg).toContain("Drop 6");
    expect(svg).not.toContain("Drop 7");
    expect(svg).toContain("COLLECTABLE"); // category chip
  });

  it("composites the background plates: covered grain + native-scale arrows", () => {
    const svg = buildMoversSvg([{ label: "TOP GAINERS", direction: "up" as const, movers: [mover()] }], {
      gameSlug: "riftbound",
      now: NOW,
      bg: {
        base: { dataUri: "data:image/png;base64,GRAIN", align: "xMidYMid" },
        arrowsRight: { dataUri: "data:image/png;base64,RIGHT", align: "xMaxYMid" },
        arrowsLeft: { dataUri: "data:image/png;base64,LEFT", align: "xMinYMid" },
      },
    });
    expect(svg).toContain('href="data:image/png;base64,GRAIN"');
    expect(svg).toContain('preserveAspectRatio="xMidYMid slice"'); // grain covers
    // Arrow plates stay at native 1920×1080 so the shapes keep their drawn scale.
    expect(svg).toMatch(/href="data:image\/png;base64,RIGHT"[^/]*width="1920" height="1080"/);
    expect(svg).toMatch(/href="data:image\/png;base64,LEFT"[^/]*width="1920" height="1080"/);
    expect(svg).toContain("hdr-scrim"); // header legibility scrim over the arrows
  });

  it("carries the Turn'em Sideways brand: logo when provided, wordmark otherwise", () => {
    const withLogo = buildMoversSvg([{ label: "TOP GAINERS", direction: "up" as const, movers: [mover()] }], { gameSlug: "riftbound", now: NOW, logoDataUri: "data:image/png;base64,LOGO" });
    expect(withLogo).toContain('href="data:image/png;base64,LOGO"');
    expect(withLogo).toContain("tes-grad"); // brand gradient defs
    expect(withLogo).toContain("Prices: TCGplayer via tcgcsv"); // footer credit

    const noLogo = buildMoversSvg([{ label: "TOP GAINERS", direction: "up" as const, movers: [mover()] }], { gameSlug: "riftbound", now: NOW });
    expect(noLogo).not.toContain("<image"); // falls back to the text wordmark
    expect(noLogo).toContain("TURN&apos;EM SIDEWAYS"); // header wordmark fallback
  });

  it("embeds real art as a clipped image when a data URI is present", () => {
    const svg = buildMoversSvg([{ label: "TOP GAINERS", direction: "up" as const, movers: [mover({ artDataUri: "data:image/png;base64,AAAA" })] }], {
      gameSlug: "riftbound",
      now: NOW,
    });
    expect(svg).toContain('href="data:image/png;base64,AAAA"');
    expect(svg).toContain('preserveAspectRatio="xMidYMid slice"');
    expect(svg).toContain("art-clip-1");
    expect(svg).not.toContain("art-glow-1"); // no generated face for this panel
  });

  it("draws the generated card face (glow + gem) when a card has no art", () => {
    const svg = buildMoversSvg([{ label: "TOP GAINERS", direction: "up" as const, movers: [mover()] }], { gameSlug: "riftbound", now: NOW });
    expect(svg).toContain("art-glow-1"); // glow gradient
    expect(svg).not.toContain("<image"); // no real-art image for this panel
  });
});

describe("wrapName", () => {
  it("keeps short names on one line", () => {
    expect(wrapName("Ahri", 500, 22)).toEqual(["Ahri", null]);
  });

  it("wraps long names at a word boundary and ellipsizes overflow", () => {
    const [l1, l2] = wrapName("Miss Fortune, Bounty Hunter (v2)", 187, 22);
    expect(l1.length).toBeGreaterThan(0);
    expect(l2).not.toBeNull();
    expect(`${l1} ${l2}`).toContain("Miss Fortune,");
  });
});

describe("truncateToWidth", () => {
  it("passes short strings through and ellipsizes long ones", () => {
    expect(truncateToWidth("short", 1000, 46, true)).toBe("short");
    const out = truncateToWidth("An Exceptionally Verbose Champion Title of Runeterra", 300, 46, true);
    expect(out.endsWith("…")).toBe(true);
    expect(out.length).toBeLessThan(20);
  });
});
