import { describe, expect, it } from "vitest";
import { PF } from "./props";
import {
  frames,
  GRAPHICS,
  graphicById,
  pendingPile,
  playOrder,
  resolveOrder,
  revealOrder,
  SCENE_OUT,
  settledFrame,
} from "./timeline";

describe("manifest", () => {
  it("has unique ids", () => {
    const ids = GRAPHICS.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("settles every graphic after its last rise and before its exit", () => {
    for (const g of GRAPHICS) {
      expect(settledFrame(g)).toBeGreaterThan(0);
      expect(settledFrame(g)).toBeLessThanOrEqual(frames(g) - SCENE_OUT);
    }
  });

  it("resolves ids", () => {
    expect(graphicById("finalize-resolve").label).toBe("Finalize vs resolve");
    expect(() => graphicById("nope" as never)).toThrow();
  });
});

describe("order arithmetic — the article's claims", () => {
  it("reveal order is turn order, starting with the Turn Player", () => {
    expect(revealOrder(["A", "B"])).toEqual(["A", "B"]);
    expect(revealOrder(["A1", "B1", "A2", "B2"])).toEqual(["A1", "B1", "A2", "B2"]);
  });

  it("play order starts with the Next Player — the article's piles", () => {
    expect(playOrder(["A", "B"])).toEqual(["B", "A"]);
    expect(playOrder(["A1", "B1", "A2", "B2"])).toEqual(["B1", "A2", "B2", "A1"]);
    expect(playOrder(["A", "B", "C", "D"])).toEqual(["B", "C", "D", "A"]);
  });

  it("the Turn Player's card always tops the pending pile", () => {
    for (const mode of PF.modes) {
      const pile = pendingPile(mode.turnOrder);
      expect(pile[pile.length - 1].owner).toBe(mode.turnOrder[0]);
      expect(pile.every((item) => item.pending)).toBe(true);
    }
  });

  it("resolution is the exact reverse of finalization", () => {
    const items = ["b", "a", "trigger"];
    expect(resolveOrder(items)).toEqual([...items].reverse());
  });
});

describe("scenario data", () => {
  it("every walkthrough ends fully finalized or resolved — nothing left pending", () => {
    for (const [id, scenario] of Object.entries(PF.scenarios)) {
      const last = scenario.states[scenario.states.length - 1];
      expect(last.items.every((item) => !item.pending), `${id} ends with pending items`).toBe(true);
    }
  });

  it("chains never grow past what a state strip can draw", () => {
    for (const scenario of Object.values(PF.scenarios)) {
      for (const state of scenario.states) {
        expect(state.items.length).toBeLessThanOrEqual(3);
      }
    }
  });
});
