import { describe, expect, it } from "vitest";
import { WPNEWS } from "./props";
import { bySection, frames, GRAPHICS, graphicById, settledFrame, SCENE_OUT, WPN_FPS } from "./timeline";

describe("wpnews timeline", () => {
  it("has a unique id per graphic", () => {
    const ids = GRAPHICS.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("resolves every id, and rejects unknown ones", () => {
    for (const g of GRAPHICS) expect(graphicById(g.id)).toBe(g);
    // @ts-expect-error probing the runtime guard with an id outside the union
    expect(() => graphicById("nope")).toThrow(/unknown/);
  });

  it("samples stills after the last element lands and before the exit fade", () => {
    for (const g of GRAPHICS) {
      const settled = settledFrame(g);
      expect(settled).toBeGreaterThan(0);
      expect(settled).toBeLessThanOrEqual(frames(g) - SCENE_OUT);
    }
  });

  it("gives every graphic enough room for its exit", () => {
    for (const g of GRAPHICS) expect(frames(g)).toBeGreaterThan(SCENE_OUT * 2);
  });

  it("converts seconds to frames at the set's fps", () => {
    expect(frames(GRAPHICS[0])).toBe(GRAPHICS[0].seconds * WPN_FPS);
  });

  it("groups the running order without losing or duplicating a graphic", () => {
    const grouped = bySection().flatMap((s) => s.graphics);
    expect(grouped).toHaveLength(GRAPHICS.length);
    expect(new Set(grouped.map((g) => g.id)).size).toBe(GRAPHICS.length);
  });
});

describe("wpnews copy", () => {
  // House style: published TES/WP copy uses colons, commas and periods, never
  // em dashes. Catches them in the content before they reach a render.
  it("has no em dashes in any on-screen string", () => {
    const offenders: string[] = [];
    const walk = (value: unknown) => {
      if (typeof value === "string") {
        if (value.includes("—")) offenders.push(value);
      } else if (Array.isArray(value)) {
        value.forEach(walk);
      } else if (value && typeof value === "object") {
        Object.values(value).forEach(walk);
      }
    };
    walk(WPNEWS);
    expect(offenders).toEqual([]);
  });

  it("keeps the pack change arithmetic straight: one common becomes the new slot", () => {
    const commonsBefore = Number(WPNEWS.packBefore.find((f) => f.label === "Commons")?.value);
    const commonsAfter = Number(WPNEWS.packAfter.find((f) => f.label === "Commons")?.value);
    expect(commonsBefore - commonsAfter).toBe(1);
    expect(WPNEWS.packAfter.find((f) => f.label === "Legend or Battlefield")?.value).toBe("1");
  });

  it("has payouts that sum to the stated prize pool", () => {
    // Each band pays every place in it, so the sum has to weight by band size.
    const seats = [1, 1, 2, 4, 8, 16, 32];
    const total = WPNEWS.payouts.reduce((sum, p, i) => sum + p.amount * seats[i], 0);
    expect(total).toBe(WPNEWS.prizePool);
  });

  it("lists payouts in descending order", () => {
    const amounts = WPNEWS.payouts.map((p) => p.amount);
    expect([...amounts].sort((a, b) => b - a)).toEqual(amounts);
  });
});
