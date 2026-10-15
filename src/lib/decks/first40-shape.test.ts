import { describe, expect, it } from "vitest";
import { estimateLines, fitGroups, groupsHeight, OPTIONAL_SLIDES, slidesFor, type First40Piece } from "./first40-shape";

const OPTS = { width: 928, available: 906, maxArt: 250, maxBody: 25 };

function group(body: string) {
  return { body };
}

describe("estimateLines", () => {
  it("wraps longer copy onto more lines", () => {
    const short = estimateLines("a".repeat(50), 25, 928);
    const long = estimateLines("a".repeat(500), 25, 928);
    expect(long).toBeGreaterThan(short);
  });

  it("fits more per line at a smaller size", () => {
    expect(estimateLines("a".repeat(300), 20, 928)).toBeLessThanOrEqual(estimateLines("a".repeat(300), 30, 928));
  });
});

describe("fitGroups", () => {
  it("keeps the designed sizes when the copy is short", () => {
    const fit = fitGroups([group("Short."), group("Also short.")], OPTS);
    expect(fit).toEqual({ artHeight: 250, bodySize: 25 });
  });

  it("shrinks until two long groups fit the slide", () => {
    // Ambessa's core slide: the case where the last line printed over the
    // FIRST 40 lockup.
    const groups = [group("x".repeat(265)), group("x".repeat(208))];
    const fit = fitGroups(groups, OPTS);
    expect(groupsHeight(groups, fit.artHeight, fit.bodySize, OPTS.width)).toBeLessThanOrEqual(OPTS.available);
  });

  it("gives up art before it gives up legible type", () => {
    const groups = [group("x".repeat(400)), group("x".repeat(400))];
    const fit = fitGroups(groups, OPTS);
    expect(fit.artHeight).toBeLessThan(OPTS.maxArt);
    expect(fit.bodySize).toBeGreaterThanOrEqual(20);
  });

  it("never returns a size below the legibility floor", () => {
    const groups = [group("x".repeat(4000)), group("x".repeat(4000))];
    expect(fitGroups(groups, OPTS).bodySize).toBe(20);
  });
});

function piece(over: Partial<First40Piece> = {}): First40Piece {
  return {
    slug: "t",
    identity: { archetype: "Aggro swarm", difficulty: "Easy", short: ["a", "b", "c"] },
    cover: { file: "a.png", height: "100%", left: "0%", top: "0%" },
    name: "T",
    epithet: "E",
    legend: {} as First40Piece["legend"],
    champion: {} as First40Piece["champion"],
    domains: [],
    hook: null,
    hookNeedsApproval: false,
    strengths: [],
    weaknesses: [],
    battlefields: [],
    core: [{ title: "c", body: "b", cards: [] }],
    deck: [{ title: "d", body: "b", cards: [] }],
    maybeboard: [{} as First40Piece["maybeboard"][number]],
    question: null,
    runes: [],
    list: [],
    mainCount: 39,
    price: { total: 0, main: 0, fixtures: 0, topCards: [], unpriced: [] },
    ...over,
  };
}

describe("slidesFor", () => {
  it("omits the optional slides from the posted set", () => {
    const slides = slidesFor(piece());
    for (const optional of OPTIONAL_SLIDES) expect(slides).not.toContain(optional);
  });

  it("puts the payoff on slide 3", () => {
    // The Akali post's only interior lift was the visual decklist; it used to
    // sit at slide 5, behind two text slides.
    expect(slidesFor(piece())[2]).toBe("list-visual");
  });

  it("collapses the deck groups into one grid rather than paginating them", () => {
    const many = piece({ deck: Array.from({ length: 5 }, (_, i) => ({ title: `g${i}`, body: "b", cards: [] })) });
    const slides = slidesFor(many);
    expect(slides.filter((s) => s.startsWith("deck-"))).toEqual(["deck-rest"]);
  });

  it("opens the body with the identity board", () => {
    expect(slidesFor(piece())[1]).toBe("identity");
  });

  it("restores them in place when asked for everything", () => {
    const all = slidesFor(piece(), true);
    for (const optional of OPTIONAL_SLIDES) expect(all).toContain(optional);
    expect(all.indexOf("weaknesses")).toBeLessThan(all.indexOf("battlefields"));
    expect(all.indexOf("list")).toBeLessThan(all.indexOf("list-visual"));
  });

  it("opens on the cover and closes on the outro either way", () => {
    for (const slides of [slidesFor(piece()), slidesFor(piece(), true)]) {
      expect(slides[0]).toBe("cover");
      expect(slides.at(-1)).toBe("outro");
    }
  });
});
