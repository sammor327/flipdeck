// Pure scene arithmetic for the Dual Queue 2v2 format explainer. Remotion-free
// (same rationale as src/remotion/timeline.ts) so the running order and the
// domain-legality maths stay unit-testable without a renderer.

import { mixHex } from "../kit/color";
import { SCENE_OUT } from "../kit/timing";
import { DOMAINS, type Domain } from "./props";

export const DQ_FPS = 30;
export const DQ_W = 1080;
export const DQ_H = 1920;

export { mixHex, SCENE_OUT };

export type SceneId =
  | "title"
  | "basics"
  | "domains"
  | "clash"
  | "swiss"
  | "cut"
  | "timing"
  | "prizes"
  | "match"
  | "logistics";

/**
 * Running order, in seconds. Total lands at 80s — inside the 30–90s brief.
 * The domain rule gets two scenes (`domains` builds a legal team, `clash`
 * breaks one) because it is the single thing about this event a viewer cannot
 * infer from any other 2v2 stream, and one scene could not both teach the rule
 * and land the counterexample.
 */
export const SCENE_SECONDS: { id: SceneId; seconds: number }[] = [
  { id: "title", seconds: 5 },
  { id: "basics", seconds: 8.5 },
  { id: "domains", seconds: 10 },
  { id: "clash", seconds: 7 },
  { id: "swiss", seconds: 7.5 },
  { id: "cut", seconds: 8 },
  { id: "timing", seconds: 10 },
  { id: "prizes", seconds: 10 },
  { id: "match", seconds: 7.5 },
  { id: "logistics", seconds: 6.5 },
];

export interface Scene {
  id: SceneId;
  from: number;
  duration: number;
}

/** Scene windows, laid end to end from frame 0. */
export function buildScenes(fps = DQ_FPS): Scene[] {
  let from = 0;
  return SCENE_SECONDS.map(({ id, seconds }) => {
    const duration = Math.round(seconds * fps);
    const scene = { id, from, duration };
    from += duration;
    return scene;
  });
}

export function totalFrames(fps = DQ_FPS): number {
  return buildScenes(fps).reduce((sum, s) => sum + s.duration, 0);
}

// ── The four-unique-domains rule, as arithmetic ─────────────────────────────

/** Domains a pair of legends covers between them, de-duplicated. */
export function domainsCovered(a: readonly Domain[], b: readonly Domain[]): Domain[] {
  return Array.from(new Set([...a, ...b]));
}

/** Domains both legends bring — non-empty means the team is illegal. */
export function sharedDomains(a: readonly Domain[], b: readonly Domain[]): Domain[] {
  return a.filter((d) => b.includes(d));
}

/** A team is legal when its two legends overlap on nothing. */
export function isLegalTeam(a: readonly Domain[], b: readonly Domain[]): boolean {
  return sharedDomains(a, b).length === 0;
}

/** The two domains a legal team gives up. */
export function uncoveredDomains(a: readonly Domain[], b: readonly Domain[]): Domain[] {
  const covered = new Set(domainsCovered(a, b));
  return DOMAINS.filter((d) => !covered.has(d));
}

/**
 * How many distinct legal domain configurations exist, counting a team as an
 * unordered pair of legends. With 6 domains and 2 per legend: choose A's pair
 * (15 ways), then B's from the remaining four (6), and halve because swapping
 * the legends is the same team — 45.
 */
export function legalDomainConfigurations(
  domainCount = DOMAINS.length,
  perLegend = 2,
): number {
  const choose = (n: number, k: number): number => {
    if (k < 0 || k > n) return 0;
    let out = 1;
    for (let i = 0; i < k; i++) out = (out * (n - i)) / (i + 1);
    return Math.round(out);
  };
  return (choose(domainCount, perLegend) * choose(domainCount - perLegend, perLegend)) / 2;
}

/**
 * Field size at each stage of the event: the full Swiss field, then the cut
 * halving down to a single winning team. Drives the funnel scene.
 */
export function cutLadder(teamCap: number, cutTo: number): { label: string; teams: number }[] {
  const rungs: { label: string; teams: number }[] = [
    { label: "SWISS FIELD", teams: teamCap },
    { label: `TOP ${cutTo}`, teams: cutTo },
  ];
  const names = ["SEMIFINALS", "FINAL", "CHAMPIONS"];
  let teams = cutTo;
  for (const label of names) {
    teams /= 2;
    if (teams < 1) break;
    rungs.push({ label, teams });
  }
  return rungs;
}
