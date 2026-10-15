// The graphics restate numbers off three spreadsheets. These tests pin the
// derived arithmetic to the sheet's own figures, so a transcription slip in
// props.ts fails here rather than shipping inside a still.
import { describe, expect, it } from "vitest";
import {
  ASSORTED_POOL,
  CUBE_TOTAL,
  GRAPHICS,
  PACK,
  POD_SIZES,
  TOTAL_RUNES,
  domainsForTheme,
  excess,
  filledLegends,
  frames,
  graphicById,
  openLegendSlots,
  packSize,
  planPod,
  reelFrames,
  settledFrame,
  sharedThemes,
} from "./timeline";
import { DOMAIN_EPICS } from "./domains.generated";
import { DECK, DOMAINS, DOMAIN_THEMES, LEGEND_PAIRS, SECTIONS, THEMES, UPDATES, type Domain } from "./props";

const pod = (players: number) => planPod(players, DECK.main, DECK.battlefields);

describe("the box", () => {
  it("totals 450 cards", () => {
    expect(CUBE_TOTAL).toBe(450);
  });

  it("splits 330 domain / 30 signature / 30 legend / 60 battlefield", () => {
    expect(DOMAINS.length * 55).toBe(330);
    expect(ASSORTED_POOL).toBe(360);
    expect(SECTIONS).toEqual({ signature: 30, legend: 30, battlefield: 60 });
  });

  it("carries 144 runes outside the drafted pool", () => {
    expect(TOTAL_RUNES).toBe(144);
  });

  it("deals fifteen-card packs", () => {
    expect(packSize()).toBe(15);
  });
});

describe("legends", () => {
  it("covers all fifteen two-domain pairings exactly once", () => {
    expect(LEGEND_PAIRS).toHaveLength(15);
    const keys = LEGEND_PAIRS.map((p) => [...p.domains].sort().join("/"));
    expect(new Set(keys).size).toBe(15);
  });

  it("has 27 of 30 slots filled, leaving the sheet's three ???", () => {
    expect(filledLegends()).toBe(27);
    expect(openLegendSlots()).toBe(3);
  });

  it("still covers an eight-person draft with the open slots", () => {
    expect(filledLegends()).toBeGreaterThanOrEqual(pod(8).legends.dealt);
  });

  it("names only domains that exist", () => {
    for (const pair of LEGEND_PAIRS) {
      for (const d of pair.domains) expect(DOMAINS).toContain(d);
      expect(pair.domains[0]).not.toBe(pair.domains[1]);
    }
  });
});

describe("themes", () => {
  it("gives every domain exactly six", () => {
    for (const d of DOMAINS) {
      expect(DOMAIN_THEMES[d]).toHaveLength(6);
      expect(new Set(DOMAIN_THEMES[d]).size).toBe(6);
    }
  });

  it("uses only the twelve named themes", () => {
    for (const d of DOMAINS) {
      for (const t of DOMAIN_THEMES[d]) expect(THEMES).toContain(t);
    }
  });

  /**
   * The Breakdown sheet keeps the map twice — domain→themes and theme→domains.
   * This is the second view, transcribed independently; deriving one from the
   * other and comparing is what catches a mis-keyed cell.
   */
  it("matches the sheet's reverse index", () => {
    const sheet: Record<string, Domain[]> = {
      Buffs: ["Order", "Body", "Calm"],
      Token: ["Chaos", "Order", "Mind"],
      Gear: ["Mind", "Calm", "Order"],
      XP: ["Body", "Chaos", "Calm"],
      Ramp: ["Calm", "Body", "Fury"],
      Hidden: ["Mind", "Fury", "Chaos"],
      Conquer: ["Fury", "Body"],
      Move: ["Chaos", "Calm", "Fury"],
      Stun: ["Order", "Chaos", "Calm"],
      Spells: ["Mind", "Fury", "Body"],
      Empowered: ["Order", "Body", "Mind", "Chaos"],
      Deathknell: ["Fury", "Mind", "Order"],
    };
    for (const theme of THEMES) {
      expect([...domainsForTheme(theme)].sort()).toEqual([...sheet[theme]].sort());
    }
  });

  /** The design claim the whole Body 3 beat rests on. */
  it("leaves no legend pairing without shared themes", () => {
    for (const pair of LEGEND_PAIRS) {
      expect(sharedThemes(pair.domains[0], pair.domains[1]).length).toBeGreaterThan(0);
    }
  });
});

describe("pod plans", () => {
  // The Draft Outcomes block of the Breakdown sheet, verbatim.
  const sheet = {
    8: { assorted: [288, 200, 88], legends: [24, 8, 16], battlefields: [48, 24, 24] },
    6: { assorted: [216, 150, 66], legends: [18, 6, 12], battlefields: [36, 18, 18] },
    4: { assorted: [144, 100, 44], legends: [12, 4, 8], battlefields: [24, 12, 12] },
  } as const;

  for (const players of POD_SIZES) {
    it(`matches the sheet for ${players} players`, () => {
      const plan = pod(players);
      const row = sheet[players];
      for (const kind of ["assorted", "legends", "battlefields"] as const) {
        const supply = plan[kind];
        expect([supply.dealt, supply.need, excess(supply)]).toEqual([...row[kind]]);
      }
    });
  }

  it("leaves 72 assorted cards in the box at eight players", () => {
    expect(pod(8).unopened).toBe(72);
  });

  it("never deals more than the box holds", () => {
    for (const players of POD_SIZES) {
      expect(pod(players).assorted.dealt).toBeLessThanOrEqual(ASSORTED_POOL);
      expect(pod(players).battlefields.dealt).toBeLessThanOrEqual(SECTIONS.battlefield);
    }
  });

  it("always deals more than the table needs", () => {
    for (const players of POD_SIZES) {
      const plan = pod(players);
      for (const kind of ["assorted", "legends", "battlefields"] as const) {
        expect(excess(plan[kind])).toBeGreaterThan(0);
      }
    }
  });

  it("covers every drafter's rune deck from the shared pool", () => {
    expect(TOTAL_RUNES).toBeGreaterThanOrEqual(8 * DECK.runes);
  });

  it("keeps the pack recipe adding up at every pod size", () => {
    for (const players of POD_SIZES) {
      const plan = pod(players);
      const dealt = plan.assorted.dealt + plan.legends.dealt + plan.battlefields.dealt;
      expect(dealt).toBe(plan.packs * packSize());
    }
  });
});

describe("change log", () => {
  it("sums Vendetta to the 94 rows on the sheet", () => {
    const vendetta = UPDATES.find((u) => u.label === "Vendetta launch")!;
    expect(vendetta.legends + vendetta.battlefields + vendetta.cards).toBe(94);
  });

  it("swapped roughly a fifth of the assorted pool", () => {
    const vendetta = UPDATES.find((u) => u.label === "Vendetta launch")!;
    expect(vendetta.cards / ASSORTED_POOL).toBeCloseTo(0.21, 2);
  });

  it("fills the ten empty battlefield slots", () => {
    const vendetta = UPDATES.find((u) => u.label === "Vendetta launch")!;
    expect(vendetta.battlefields).toBe(10);
  });
});

describe("running order", () => {
  it("has unique ids", () => {
    expect(new Set(GRAPHICS.map((g) => g.id)).size).toBe(GRAPHICS.length);
  });

  it("resolves every id", () => {
    for (const g of GRAPHICS) expect(graphicById(g.id)).toBe(g);
  });

  it("rejects unknown ids", () => {
    // @ts-expect-error — guarding the runtime path a bad --only= flag takes.
    expect(() => graphicById("nope")).toThrow(/unknown cube graphic/);
  });

  it("samples stills inside each graphic", () => {
    for (const g of GRAPHICS) {
      expect(settledFrame(g)).toBeGreaterThan(0);
      expect(settledFrame(g)).toBeLessThan(frames(g));
    }
  });

  it("stitches a reel the length of its parts", () => {
    expect(reelFrames()).toBe(GRAPHICS.reduce((n, g) => n + frames(g), 0));
  });
});

describe("domain guides", () => {
  it("has epics for every domain", () => {
    for (const d of DOMAINS) {
      expect(DOMAIN_EPICS[d].length).toBeGreaterThan(0);
      // A domain column is 55 cards; a top-shelf bigger than ~a quarter of it
      // would mean the rarity lookup matched the wrong printing somewhere.
      expect(DOMAIN_EPICS[d].length).toBeLessThanOrEqual(15);
    }
  });

  it("keeps slugs unique within and across domains", () => {
    const all = DOMAINS.flatMap((d) => DOMAIN_EPICS[d].map((e) => e.slug));
    expect(new Set(all).size).toBe(all.length);
  });

  it("sorts each domain's epics bombs-first", () => {
    for (const d of DOMAINS) {
      const costs = DOMAIN_EPICS[d].map((e) => Number(e.energy || 0));
      for (let i = 1; i < costs.length; i++) expect(costs[i]).toBeLessThanOrEqual(costs[i - 1]);
    }
  });

  it("has a guide graphic per domain in the running order", () => {
    for (const d of DOMAINS) {
      expect(GRAPHICS.some((g) => g.id === `guide-${d.toLowerCase()}`)).toBe(true);
    }
  });
});

describe("pack recipe", () => {
  it("guarantees every drafter three legends and six battlefields", () => {
    expect(PACK.legend * 3).toBe(3);
    expect(PACK.battlefield * 3).toBe(6);
  });
});
