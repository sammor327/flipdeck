import { describe, expect, it } from "vitest";
import { TWOS } from "./props";
import {
  alternatesTeams,
  buildReel,
  frames,
  GRAPHICS,
  graphicById,
  reelFrames,
  SCENE_OUT,
  seatAt,
  seatLabel,
  settledFrame,
  TWOS_FPS,
} from "./timeline";

describe("2v2 graphics manifest", () => {
  it("gives every graphic a unique id", () => {
    const ids = GRAPHICS.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("holds every graphic on screen long enough to read as a cutaway", () => {
    for (const g of GRAPHICS) expect(g.seconds).toBeGreaterThanOrEqual(6);
  });

  it("samples stills after the animation lands and before the exit fade", () => {
    for (const g of GRAPHICS) {
      const still = settledFrame(g);
      expect(still).toBeGreaterThanOrEqual(TWOS_FPS); // never mid rise-in
      expect(still).toBeLessThanOrEqual(frames(g) - SCENE_OUT - 1);
    }
  });

  it("looks graphics up by id and rejects unknown ones", () => {
    expect(graphicById("turn-order").label).toBe("Turn order");
    // @ts-expect-error — guarding the runtime path, not the type
    expect(() => graphicById("no-such-graphic")).toThrow(/unknown 2v2 graphic/);
  });
});

describe("2v2 reel", () => {
  it("lays segments end to end with no gaps or overlaps", () => {
    const reel = buildReel();
    expect(reel[0].from).toBe(0);
    for (let i = 1; i < reel.length; i++) {
      expect(reel[i].from).toBe(reel[i - 1].from + reel[i - 1].duration);
    }
  });

  it("covers every graphic exactly once, in manifest order", () => {
    expect(buildReel().map((s) => s.id)).toEqual(GRAPHICS.map((g) => g.id));
  });

  it("totals the sum of its segments", () => {
    expect(reelFrames()).toBe(buildReel().reduce((sum, s) => sum + s.duration, 0));
  });
});

describe("2v2 turn order", () => {
  it("seats four players, an A and a B for each team", () => {
    expect(TWOS.seats).toHaveLength(4);
    for (const team of [1, 2] as const) {
      const slots = TWOS.seats.filter((s) => s.team === team).map((s) => s.slot);
      expect(slots.sort()).toEqual(["A", "B"]);
    }
  });

  it("never lets a team take two turns in a row, including around the wrap", () => {
    expect(alternatesTeams(TWOS.seats)).toBe(true);
  });

  it("cycles seats, wrapping in both directions", () => {
    expect(seatLabel(seatAt(TWOS.seats, 0))).toBe("TEAM 1 A");
    expect(seatLabel(seatAt(TWOS.seats, 4))).toBe("TEAM 1 A");
    expect(seatAt(TWOS.seats, -1)).toEqual(TWOS.seats[3]);
  });

  it("catches a seating order that would double up a team", () => {
    expect(alternatesTeams([
      { team: 1, slot: "A" },
      { team: 1, slot: "B" },
      { team: 2, slot: "A" },
      { team: 2, slot: "B" },
    ])).toBe(false);
  });
});

describe("2v2 rules data", () => {
  it("raises the score target above the 1v1 game", () => {
    expect(TWOS.pointsToWin).toBeGreaterThan(TWOS.soloPointsToWin);
  });

  it("caps points per turn at one per battlefield", () => {
    expect(TWOS.pointsPerTurn).toBe(TWOS.battlefieldCount);
  });

  it("keeps the cheat sheet honest about which rows actually change", () => {
    for (const row of TWOS.diff) {
      if (row.changed) expect(row.solo).not.toBe(row.duo);
      else expect(row.solo).toBe(row.duo);
    }
  });

  it("states the battlefield and score changes the script calls out", () => {
    const byLabel = Object.fromEntries(TWOS.diff.map((r) => [r.label, r]));
    expect(byLabel.Battlefields).toMatchObject({ solo: "2", duo: "3" });
    expect(byLabel["Points to win"]).toMatchObject({ solo: "8", duo: "11" });
  });
});
