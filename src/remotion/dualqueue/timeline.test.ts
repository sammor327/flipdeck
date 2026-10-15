import { describe, expect, it } from "vitest";
import { DOMAINS, DUAL_QUEUE, type Domain } from "./props";
import {
  buildScenes,
  cutLadder,
  domainsCovered,
  DQ_FPS,
  isLegalTeam,
  legalDomainConfigurations,
  SCENE_SECONDS,
  sharedDomains,
  totalFrames,
  uncoveredDomains,
} from "./timeline";

describe("dual queue timeline", () => {
  it("lays scenes end to end with no gaps or overlaps", () => {
    const scenes = buildScenes();
    expect(scenes[0].from).toBe(0);
    for (let i = 1; i < scenes.length; i++) {
      expect(scenes[i].from).toBe(scenes[i - 1].from + scenes[i - 1].duration);
    }
  });

  it("keeps the whole piece inside the 30–90s brief", () => {
    const seconds = totalFrames() / DQ_FPS;
    expect(seconds).toBeGreaterThanOrEqual(30);
    expect(seconds).toBeLessThanOrEqual(90);
  });

  it("covers every scene in the running order exactly once", () => {
    const ids = buildScenes().map((s) => s.id);
    expect(ids).toEqual(SCENE_SECONDS.map((s) => s.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("four unique domains rule", () => {
  it("accepts two legends with no shared domain", () => {
    const a: Domain[] = ["Fury", "Body"];
    const b: Domain[] = ["Mind", "Order"];
    expect(isLegalTeam(a, b)).toBe(true);
    expect(domainsCovered(a, b)).toHaveLength(4);
    expect(uncoveredDomains(a, b).sort()).toEqual(["Calm", "Chaos"]);
  });

  it("rejects the Master Yi / Yasuo pairing named in the announcement", () => {
    const { shared } = DUAL_QUEUE.clashExample;
    const yi: Domain[] = [shared, "Body"];
    const yasuo: Domain[] = [shared, "Fury"];
    expect(isLegalTeam(yi, yasuo)).toBe(false);
    expect(sharedDomains(yi, yasuo)).toEqual([shared]);
    // The whole point: a shared domain means three covered, not four.
    expect(domainsCovered(yi, yasuo)).toHaveLength(3);
  });

  it("the scene's own legal example really is legal", () => {
    const { aDomains, bDomains } = DUAL_QUEUE.legalExample;
    expect(isLegalTeam(aDomains, bDomains)).toBe(true);
    expect(domainsCovered(aDomains, bDomains)).toHaveLength(DUAL_QUEUE.requiredDomains);
  });

  it("counts 45 legal configurations, matching a brute-force enumeration", () => {
    const pairs: Domain[][] = [];
    for (let i = 0; i < DOMAINS.length; i++) {
      for (let j = i + 1; j < DOMAINS.length; j++) pairs.push([DOMAINS[i], DOMAINS[j]]);
    }
    let found = 0;
    for (let i = 0; i < pairs.length; i++) {
      // j > i keeps the team unordered — swapping the legends is the same team.
      for (let j = i + 1; j < pairs.length; j++) {
        if (isLegalTeam(pairs[i], pairs[j])) found++;
      }
    }
    expect(found).toBe(45);
    expect(legalDomainConfigurations(DOMAINS.length, 2)).toBe(45);
  });
});

describe("cut ladder", () => {
  it("halves from the cut down to a single winning team", () => {
    const rungs = cutLadder(32, 8);
    expect(rungs.map((r) => r.teams)).toEqual([32, 8, 4, 2, 1]);
    expect(rungs[0].label).toBe("SWISS FIELD");
    expect(rungs[rungs.length - 1].label).toBe("CHAMPIONS");
  });
});

describe("prize structure", () => {
  it("pays out exactly the guaranteed pool across the top 8", () => {
    // 5th–8th is one row covering four teams.
    const total = DUAL_QUEUE.payouts.reduce(
      (sum, p) => sum + p.teamUsd * (p.place.includes("–") ? 4 : 1),
      0,
    );
    expect(total).toBe(DUAL_QUEUE.prizePoolUsd);
  });

  it("leaves every paid team ahead of its entry fee", () => {
    for (const p of DUAL_QUEUE.payouts) {
      expect(p.teamUsd).toBeGreaterThan(DUAL_QUEUE.entryFeeUsd);
    }
  });
});
