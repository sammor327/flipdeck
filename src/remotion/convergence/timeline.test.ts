import { describe, expect, it } from "vitest";
import { buildScenes, CONV_FPS, groupOfCell, mixHex, SCENE_SECONDS, totalFrames } from "./timeline";

describe("convergence timeline", () => {
  it("lays scenes end to end with no gaps or overlaps", () => {
    const scenes = buildScenes();
    expect(scenes[0].from).toBe(0);
    for (let i = 1; i < scenes.length; i++) {
      expect(scenes[i].from).toBe(scenes[i - 1].from + scenes[i - 1].duration);
    }
  });

  it("keeps the whole piece inside the 30–90s brief", () => {
    const seconds = totalFrames() / CONV_FPS;
    expect(seconds).toBeGreaterThanOrEqual(30);
    expect(seconds).toBeLessThanOrEqual(90);
  });

  it("covers every scene in the running order exactly once", () => {
    const ids = buildScenes().map((s) => s.id);
    expect(ids).toEqual(SCENE_SECONDS.map((s) => s.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("splits the 16×16 field into four 8×8 quadrants of 64", () => {
    const counts = [0, 0, 0, 0];
    for (let r = 0; r < 16; r++) {
      for (let c = 0; c < 16; c++) counts[groupOfCell(r, c)]++;
    }
    expect(counts).toEqual([64, 64, 64, 64]);
  });

  it("samples the brand gradient at both ends and the midpoint", () => {
    expect(mixHex("#11b6fb", "#1bef19", 0)).toBe("#11b6fb");
    expect(mixHex("#11b6fb", "#1bef19", 1)).toBe("#1bef19");
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
  });
});
