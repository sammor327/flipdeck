// House style: no em dash reaches a graphic (owner-directed 2026-08-01).
//
// The generated props files are the last stop before a slide renders, so
// scanning those catches both hand-written copy and anything the card catalog
// hands through. A failure here means new copy needs rewriting, or a new
// catalog string needs stripEmDash.

import { describe, expect, it } from "vitest";
import { stripEmDash } from "./catalog";
import { F40_PIECES } from "../../remotion/decks/first40.generated";
import { JUDGE_PIECES } from "../../remotion/decks/judge.generated";
import { PIECES } from "../../remotion/decks/pieces.generated";
import { PROFILES } from "../../remotion/players/players.generated";
import { LEGEND_CARDS } from "../../remotion/players/legends.generated";

const EM_DASH = "—";

/** Every string in a props tree, with the path that reached it. */
function strings(node: unknown, path = ""): { path: string; text: string }[] {
  if (typeof node === "string") return [{ path, text: node }];
  if (Array.isArray(node)) return node.flatMap((v, i) => strings(v, `${path}[${i}]`));
  if (node && typeof node === "object") {
    return Object.entries(node).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  }
  return [];
}

describe("stripEmDash", () => {
  it("reads a keyword separator as a colon", () => {
    expect(stripEmDash("[DEATHKNELL] — Play two 3 Might Mech unit tokens.")).toBe(
      "[DEATHKNELL]: Play two 3 Might Mech unit tokens."
    );
    expect(stripEmDash("LEGION — I cost 2 less.")).toBe("LEGION: I cost 2 less.");
  });

  it("reads a mid-sentence dash as a comma", () => {
    expect(stripEmDash("Move a friendly unit — and ready it.")).toBe("Move a friendly unit, and ready it.");
  });

  it("leaves text without one untouched", () => {
    expect(stripEmDash("Draw 1, then discard 1.")).toBe("Draw 1, then discard 1.");
  });

  it("is idempotent", () => {
    const once = stripEmDash("[FLOW] — Recycle 2 cards.");
    expect(stripEmDash(once)).toBe(once);
  });
});

describe("rendered copy", () => {
  it("carries no em dash in the First 40 carousels", () => {
    const bad = strings(F40_PIECES, "F40").filter((s) => s.text.includes(EM_DASH));
    expect(bad.map((b) => `${b.path}: ${b.text}`)).toEqual([]);
  });

  it("carries no em dash in the Judge's Corner carousels", () => {
    const bad = strings(JUDGE_PIECES, "JUDGE").filter((s) => s.text.includes(EM_DASH));
    expect(bad.map((b) => `${b.path}: ${b.text}`)).toEqual([]);
  });

  it("carries no em dash in the beginner guides", () => {
    const bad = strings(PIECES, "GUIDES").filter((s) => s.text.includes(EM_DASH));
    expect(bad.map((b) => `${b.path}: ${b.text}`)).toEqual([]);
  });

  it("carries no em dash in the player profile cards", () => {
    const bad = strings(PROFILES, "PLAYERS").filter((s) => s.text.includes(EM_DASH));
    expect(bad.map((b) => `${b.path}: ${b.text}`)).toEqual([]);
  });

  it("carries no em dash in the legend race cards and decklists", () => {
    const bad = strings(LEGEND_CARDS, "LEGENDS").filter((s) => s.text.includes(EM_DASH));
    expect(bad.map((b) => `${b.path}: ${b.text}`)).toEqual([]);
  });
});
