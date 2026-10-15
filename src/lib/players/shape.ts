// Shapes the player-profile carousel renders from. Nothing in here touches
// the filesystem or the Rift Registry: the composition imports this file and
// the generated props only, so the Remotion bundle never drags `fs` in (the
// same rule the First 40 and Judge's Corner pipelines follow).

/** One "Best Of": the player was the top-placed pilot on this legend at N events. */
export interface BestOf {
  champion: string;
  legend: string;
  count: number;
  /** File under public/players/legends/, or null when the Registry has no portrait. */
  art: string | null;
  /** Event ids the Best Of was earned at, most recent first. For the caption. */
  events: string[];
}

/** One counted Regional Qualifier result, for the caption and for auditing. */
export interface ProfileResult {
  event: string;
  eventName: string;
  /** Timeline label, e.g. "LOS ANGELES". */
  city: string;
  /** Timeline sub-label, e.g. "REGIONAL QUALIFIER". */
  kind: string;
  date: string | null;
  rank: number | null;
  record: string;
  legend: string | null;
  champion: string | null;
  /** Portrait of the legend played, under public/players/legends/, or null. */
  art: string | null;
  day2: boolean;
  bestOf: boolean;
}

export interface PlayerProfile {
  slug: string;
  playerIds: number[];
  /** Display handle without the team tag. */
  name: string;
  /** Team tag as the Registry has it, or null. */
  team: string | null;
  /** Team name spelled out under the handle, or null. */
  teamName: string | null;
  /** File under public/players/headshots/, or null for the silhouette. */
  headshot: string | null;
  wins: number;
  losses: number;
  ties: number;
  /** Carde.io convention: a tie counts one third of a win. 0..1. */
  matchWinPct: number;
  events: number;
  day2s: number;
  top8s: number;
  /** First-place finishes. Named `titles` so it cannot be confused with match wins. */
  titles: number;
  bestFinish: number | null;
  bestOf: BestOf[];
  results: ProfileResult[];
  /** Footer line, e.g. "Through RQ Los Angeles, Sep 2026". */
  asOfLabel: string;
}
