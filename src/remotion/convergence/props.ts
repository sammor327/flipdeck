// Event data for the Convergence #2 format explainer. Everything the video
// states comes from here so a future Convergence #3 is a props swap, not a
// component rewrite. Remotion-free by design.

export interface Payout {
  /** e.g. "1st", "3rd–4th", "9th–16th" */
  place: string;
  /** USD per player at that placement */
  amount: number;
}

export interface StackExample {
  label: string;
  total: number;
}

export interface ConvergenceProps {
  eventName: string;
  tagline: string;
  entryFeeUsd: number;
  playerCap: number;
  groupCount: number;
  groupSize: number;
  swissRounds: number;
  roundMinutes: number;
  advancePerGroup: number;
  paidPerGroup: number;
  cardPool: string[];
  /** Headline "up to" figure — the pool scales with attendance. */
  prizePoolUsd: number;
  groupPoolPerGroupUsd: number;
  groupPoolTotalUsd: number;
  championshipPoolUsd: number;
  groupPayouts: Payout[];
  championshipPayouts: Payout[];
  stackExamples: StackExample[];
  tiebreakers: { code: string; name: string }[];
  checkInOpens: string;
  checkInCloses: string;
  roundOneStarts: string;
  timezone: string;
  broadcastPartner: string;
  platformPartner: string;
  communityCta: string;
  /**
   * staticFile()-relative music bed. Optional: the composition renders silent
   * without it, so a fresh clone still builds even though the licensed track
   * lives under the gitignored public/shorts-src/.
   */
  musicSrc?: string;
}

export const CONVERGENCE_2: ConvergenceProps = {
  eventName: "CONVERGENCE #2",
  tagline: "256 PLAYERS · 4 GROUPS · ONE CHAMPION",
  entryFeeUsd: 30,
  playerCap: 256,
  groupCount: 4,
  groupSize: 64,
  swissRounds: 5,
  roundMinutes: 60,
  advancePerGroup: 4,
  paidPerGroup: 8,
  cardPool: ["ORIGINS", "SPIRIT FORGED", "UNLEASHED", "VENDETTA"],
  prizePoolUsd: 5500,
  groupPoolPerGroupUsd: 1000,
  groupPoolTotalUsd: 4000,
  championshipPoolUsd: 1500,
  groupPayouts: [
    { place: "1st", amount: 200 },
    { place: "2nd", amount: 170 },
    { place: "3rd–4th", amount: 125 },
    { place: "5th–8th", amount: 95 },
  ],
  championshipPayouts: [
    { place: "Champion", amount: 325 },
    { place: "2nd", amount: 225 },
    { place: "3rd–4th", amount: 175 },
    { place: "5th–8th", amount: 100 },
    { place: "9th–16th", amount: 50 },
  ],
  stackExamples: [
    { label: "Group winner + Champion", total: 525 },
    { label: "Group winner + Runner-up", total: 425 },
    { label: "Group winner + Top 4", total: 375 },
    { label: "Group winner + Top 8", total: 300 },
    { label: "Group 5th–8th, no qualification", total: 95 },
  ],
  tiebreakers: [
    { code: "OMW%", name: "Opponents' Match Win %" },
    { code: "GW%", name: "Game Win %" },
    { code: "OGW%", name: "Opponents' Game Win %" },
  ],
  checkInOpens: "7:00 AM",
  checkInCloses: "7:45 AM",
  roundOneStarts: "8:00 AM",
  timezone: "PT",
  broadcastPartner: "TURN'EM SIDEWAYS",
  platformPartner: "TOPDECK.GG",
  communityCta: "JOIN THE EVENT DISCORD",
  musicSrc: "shorts-src/convergence-bed.mp3",
};
