// Event data for the Dual Queue 2v2 format explainer. Everything the video
// states comes from here so a second Dual Queue is a props swap, not a
// component rewrite. Remotion-free by design.

/** The six Riftbound domains. A legend brings two of them. */
export const DOMAINS = ["Body", "Calm", "Chaos", "Fury", "Mind", "Order"] as const;
export type Domain = (typeof DOMAINS)[number];

export interface Payout {
  /** e.g. "1st", "5th–8th" */
  place: string;
  /** USD to the team at that placement */
  teamUsd: number;
}

export interface Clock {
  city: string;
  time: string;
  /** The host city — rendered in the accent rather than plain ink. */
  host?: boolean;
}

/** One column of the end-of-round timing comparison. */
export interface TimingColumn {
  stage: string;
  /** Extra individual player turns after the active turn finishes. */
  extraTurns: number | null;
  lines: string[];
  /** Finals get the gold treatment — they are the untimed exception. */
  final?: boolean;
}

/** A worked legend pairing used to teach the domain rule. */
export interface LegendPair {
  aName: string;
  aDomains: [Domain, Domain];
  bName: string;
  bDomains: [Domain, Domain];
}

export interface DualQueueProps {
  eventName: string;
  tagline: string;
  host: string;
  dateLine: string;
  clocks: Clock[];

  teamCap: number;
  playerCap: number;
  entryFeeUsd: number;
  prizePoolUsd: number;

  swissRounds: number;
  roundMinutes: number;
  cutTo: number;
  matchFormat: string;
  latestSet: string;

  /** Domains a legal team must cover, out of DOMAINS.length. */
  requiredDomains: number;
  /** Domains each legend contributes. */
  domainsPerLegend: number;
  /** The illegal pairing named in the announcement. */
  clashExample: { aName: string; bName: string; shared: Domain };
  /** A legal pairing, built from domains only — see the note in scenes.tsx. */
  legalExample: { aDomains: [Domain, Domain]; bDomains: [Domain, Domain] };

  payouts: Payout[];
  timing: TimingColumn[];

  matchSteps: { title: string; detail: string }[];
  requirements: string[];

  standingsPlatform: string;
  gamePlatform: string;
  commsPlatform: string;
  communityCta: string;

  /**
   * staticFile()-relative music bed. Optional: the composition renders silent
   * without it, so a fresh clone still builds even though licensed tracks live
   * under the gitignored public/shorts-src/.
   */
  musicSrc?: string;
}

export const DUAL_QUEUE: DualQueueProps = {
  eventName: "DUAL QUEUE",
  tagline: "RIFTBOUND'S FIRST ONLINE 2v2 TOURNAMENT",
  host: "THE MAGMA CHAMBER",
  dateLine: "SUNDAY, AUGUST 9",
  clocks: [
    { city: "HELSINKI", time: "18:00", host: true },
    { city: "BERLIN", time: "17:00" },
    { city: "LONDON", time: "16:00" },
    { city: "NEW YORK", time: "11:00" },
    { city: "LOS ANGELES", time: "08:00" },
  ],

  teamCap: 32,
  playerCap: 64,
  entryFeeUsd: 15,
  prizePoolUsd: 500,

  swissRounds: 5,
  roundMinutes: 60,
  cutTo: 8,
  matchFormat: "BEST OF 1",
  latestSet: "VENDETTA",

  requiredDomains: 4,
  domainsPerLegend: 2,
  clashExample: { aName: "MASTER YI", bName: "YASUO", shared: "Calm" },
  legalExample: { aDomains: ["Fury", "Body"], bDomains: ["Mind", "Order"] },

  payouts: [
    { place: "1st", teamUsd: 200 },
    { place: "2nd", teamUsd: 100 },
    { place: "3rd", teamUsd: 60 },
    { place: "4th", teamUsd: 40 },
    { place: "5th–8th", teamUsd: 25 },
  ],

  timing: [
    {
      stage: "SWISS ROUNDS",
      extraTurns: 3,
      lines: ["Most points wins", "Must lead by 2+", "Otherwise it's a draw"],
    },
    {
      stage: "QUARTERS & SEMIS",
      extraTurns: 3,
      lines: ["Most points wins", "No draws", "If tied: next point wins"],
    },
    {
      stage: "FINALS",
      extraTurns: null,
      lines: ["Untimed", "Play it out", "Decided on the board"],
      final: true,
    },
  ],

  matchSteps: [
    { title: "PAIRINGS", detail: "Posted on Topdeck at the start of each round" },
    { title: "MATCH ROOM", detail: "Both teams join Discord voice together" },
    { title: "CREATE GAME", detail: "One player hosts on TCG Arena, shares the code" },
    { title: "REPORT", detail: "Result goes back on Topdeck" },
  ],

  requirements: [
    "Decklists submitted on Topdeck before start — no list, no pairing",
    "All decklists are published",
    "Every player in Discord voice for their matches",
    "Selected matches are streamed as features",
  ],

  standingsPlatform: "TOPDECK.GG",
  gamePlatform: "TCG ARENA",
  commsPlatform: "DISCORD",
  communityCta: "JOIN THE MAGMA CHAMBER",
};
