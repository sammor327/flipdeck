import { describe, expect, it } from "vitest";
import { cardScene, DURATION_FRAMES, FPS, INTRO_FRAMES, OUTRO_FRAMES } from "./timeline";

describe("cardScene", () => {
  it("splits the mid-section evenly for three movers", () => {
    expect(cardScene(0, 3)).toEqual({ from: 75, duration: 150 });
    expect(cardScene(1, 3)).toEqual({ from: 225, duration: 150 });
    expect(cardScene(2, 3)).toEqual({ from: 375, duration: 150 });
  });

  it("gives fewer movers longer scenes, still ending at the outro", () => {
    expect(cardScene(0, 2)).toEqual({ from: 75, duration: 225 });
    expect(cardScene(1, 2)).toEqual({ from: 300, duration: 225 });
    expect(cardScene(0, 1)).toEqual({ from: 75, duration: 450 });
  });

  it("fits four scenes (2 playables + 2 collectables) in the mid-section", () => {
    expect(cardScene(0, 4)).toEqual({ from: 75, duration: 112 });
    expect(cardScene(3, 4)).toEqual({ from: 411, duration: 112 });
  });

  it("keeps the total budget at exactly 20 seconds", () => {
    expect(DURATION_FRAMES).toBe(20 * FPS);
    for (const count of [1, 2, 3]) {
      const last = cardScene(count - 1, count);
      expect(last.from + last.duration).toBeLessThanOrEqual(DURATION_FRAMES - OUTRO_FRAMES);
      expect(cardScene(0, count).from).toBe(INTRO_FRAMES);
    }
  });
});
