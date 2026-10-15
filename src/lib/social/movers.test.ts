import { describe, expect, it } from "vitest";
import { buildTweetText, classifyCard, pickTopMovers, priorityScore, shortDate, splitByDirection } from "./movers";

const NOW = new Date(2026, 6, 10, 9, 0, 0); // July 10, 2026 local

function candidate(name: string, delta: number | null, price = 10) {
  return { name, movePct: delta, price };
}

describe("pickTopMovers", () => {
  it("ranks by absolute 24h move, both directions", () => {
    const picked = pickTopMovers([
      candidate("small up", 2),
      candidate("big down", -9),
      candidate("mid up", 5),
      candidate("biggest up", 11),
    ]);
    expect(picked.map((p) => p.name)).toEqual(["biggest up", "big down", "mid up"]);
  });

  it("excludes null and exactly-flat deltas", () => {
    const picked = pickTopMovers([candidate("no stat", null), candidate("flat", 0), candidate("mover", 1)]);
    expect(picked.map((p) => p.name)).toEqual(["mover"]);
  });

  it("breaks delta ties toward the pricier card", () => {
    const picked = pickTopMovers([candidate("cheap", 5, 0.5), candidate("pricey", 5, 20)], 1);
    expect(picked[0].name).toBe("pricey");
  });

  it("returns fewer than n when the pool is small", () => {
    expect(pickTopMovers([candidate("only", 3)], 3)).toHaveLength(1);
  });
});

describe("classifyCard", () => {
  const base = { name: "Ahri - Alluring", rarity: "Rare", setName: "Origins", collectorNumber: "066" };

  it("keeps standard prints playable at every normal rarity", () => {
    for (const rarity of ["Common", "Uncommon", "Rare", "Epic", "Legendary"]) {
      expect(classifyCard({ ...base, rarity })).toBe("playable");
    }
  });

  it("flags alternate arts, variant numbers, and showcase rarities as collectable", () => {
    expect(classifyCard({ ...base, name: "Ahri - Alluring (Alternate Art)" })).toBe("collectable");
    expect(classifyCard({ ...base, collectorNumber: "066a" })).toBe("collectable");
    expect(classifyCard({ ...base, rarity: "Showcase" })).toBe("collectable");
    expect(classifyCard({ ...base, rarity: "Promo" })).toBe("collectable");
  });

  it("flags limited/promo sets as collectable", () => {
    expect(classifyCard({ ...base, setName: "Riftbound Organized Play Promotional Cards" })).toBe("collectable");
    expect(classifyCard({ ...base, setName: "Riftbound Judge Promotional Cards" })).toBe("collectable");
    expect(classifyCard({ ...base, setName: "Riftbound Worlds Bundle 2025" })).toBe("collectable");
  });
});

describe("priorityScore + splitByDirection (play-frequency weighting)", () => {
  const card = (delta: number, playScore: number, price = 10) => ({ movePct: delta, playScore, price });

  it("boosts played cards so a staple's small move can beat an outlier spike", () => {
    // A heavily-played card up 8% should out-prioritize an unplayed 40% spike.
    expect(priorityScore(8, 0.35)).toBeGreaterThan(priorityScore(40, 0));
    // …but among equally-played cards, the bigger move still wins.
    expect(priorityScore(12, 0.2)).toBeGreaterThan(priorityScore(8, 0.2));
  });

  it("splits into gainers and losers, each ranked by play-weighted priority", () => {
    const { gainers, losers } = splitByDirection([
      card(40, 0, 90), // unplayed collectable spike
      card(9, 0.35, 20), // played staple, smaller move
      card(-8, 0.3, 30), // played drop
      card(-30, 0, 5), // unplayed crash
    ]);
    expect(gainers[0].playScore).toBe(0.35); // staple leads gainers over the 40% spike
    expect(losers[0].playScore).toBe(0.3); // played drop leads losers over the 30% crash
  });

  it("ignores essentially-flat cards (|move| < minAbs) and null deltas", () => {
    const { gainers, losers } = splitByDirection([card(0.4, 0.9), { movePct: null, playScore: 0.9, price: 5 }]);
    expect(gainers).toHaveLength(0);
    expect(losers).toHaveLength(0);
  });
});

describe("buildTweetText", () => {
  const sections = [
    {
      label: "Playables",
      movers: [
        { name: "Yasuo - Windrider", price: 12.4, movePct: 9.6 },
        { name: "Jinx - Loose Cannon", price: 24.1, movePct: -6.2 },
      ],
    },
    {
      label: "Collectables",
      movers: [
        { name: "Jinx - Rebel", price: 94.21, movePct: 39.9 },
        { name: "Teemo - Scout (Alternate Art)", price: 15.82, movePct: 32.0 },
      ],
    },
  ];

  it("includes header date, section labels, mover lines, and hashtags", () => {
    const text = buildTweetText(sections, { gameName: "Riftbound", now: NOW });
    expect(text).toContain(`Riftbound daily movers — ${shortDate(NOW)}`);
    expect(text).toContain("Playables:");
    expect(text).toContain("Collectables:");
    expect(text).toContain("+9.6% Yasuo - Windrider → $12.40");
    expect(text).toContain("+39.9% Jinx - Rebel → $94.21");
    expect(text).toContain("#Riftbound");
  });

  it("drops empty sections", () => {
    const text = buildTweetText([sections[0], { label: "Collectables", movers: [] }], {
      gameName: "Riftbound",
      now: NOW,
    });
    expect(text).not.toContain("Collectables:");
  });

  it("stays within 280 chars even with absurdly long card names", () => {
    const long = sections.map((s) => ({
      ...s,
      movers: s.movers.map((m, i) => ({ ...m, name: `${"Extremely Long Legendary Champion Name ".repeat(3)}${i}` })),
    }));
    const text = buildTweetText(long, { gameName: "Riftbound", now: NOW });
    expect(text.length).toBeLessThanOrEqual(280);
    // The numbers must survive truncation — they are the content.
    expect(text).toContain("$94.21");
    expect(text).toContain("+39.9%");
  });

  it("honors a custom hashtag string", () => {
    const text = buildTweetText(sections, { gameName: "Riftbound", now: NOW, hashtags: "#LoL" });
    expect(text).toContain("#LoL");
    expect(text).not.toContain("#TCG");
  });
});
