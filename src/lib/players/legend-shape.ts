// Shapes the legend card and its decklist carousel render from. No filesystem
// imports: the compositions pull this file and the generated props only.

/** Where the legend's full-body art sits on the card, in card pixels. */
export interface HeroPlacement {
  /** File under public/legends/. */
  file: string;
  left: number;
  top: number;
  height: number;
  /** Where the head's centre lands on the 1080×1350 card; the tall card rescales around it. */
  anchor: { x: number; y: number };
}

/** One Regional Qualifier on the timeline: who was the top pilot on the legend. */
export interface LegendRaceRow {
  event: string;
  eventName: string;
  city: string;
  kind: string;
  date: string | null;
  rank: number;
  record: string;
  playerId: number;
  /** The tag the pilot registered under at that event. */
  tag: string;
  /** Square headshot under public/players/headshots/, or null for the silhouette. */
  headshot: string | null;
  day2: boolean;
  /** The pilot won the whole event on this legend. */
  won: boolean;
  /** How many pilots fielded the legend there. */
  fielded: number;
}

export interface LegendDeckCard {
  card: string;
  qty: number;
  /** File under public/deck-cards/, or null when no art could be found. */
  art: string | null;
}

export interface LegendBattlefield {
  card: string;
  art: string | null;
  /** True when the vendored scan is already wider than tall. */
  landscape: boolean;
}

/** One round of a pilot's run at the event. */
export interface LegendRunRound {
  round: number;
  /** "unknown" is a round inside the run the export has no pairing for. */
  result: "win" | "loss" | "draw" | "bye" | "unknown";
  opponent: { tag: string; legend: string | null; art: string | null } | null;
}

/** The registered decklist of one race winner, one carousel slide. */
export interface LegendDeck {
  event: string;
  eventName: string;
  city: string;
  date: string | null;
  rank: number;
  record: string;
  playerId: number;
  tag: string;
  headshot: string | null;
  /** Full 700×1080 cut-out under public/players/headshots/, or null for the silhouette. */
  headshotTall: string | null;
  deckName: string | null;
  champion: LegendDeckCard | null;
  domains: string[];
  main: LegendDeckCard[];
  battlefields: LegendBattlefield[];
  runes: { domain: string; qty: number }[];
  sideboard: LegendDeckCard[];
  /** Round by round, byes included, in play order. Empty when the export has no rounds. */
  run: LegendRunRound[];
  /** Set slug the event was played in ("vendetta"), for the logo and plate; null when unknown. */
  set: string | null;
}

/** The tall deck slide's layout. "corner" was Sam's pick of three on 2026-10-12; the others are gone. */
export const TALL_VARIANTS = ["corner"] as const;
export type TallVariant = (typeof TALL_VARIANTS)[number];

export interface LegendCardData {
  slug: string;
  legend: string;
  champion: string;
  title: string;
  /** Registry portrait under public/players/legends/, or null. */
  portrait: string | null;
  hero: HeroPlacement;
  race: LegendRaceRow[];
  /** Every match on the legend at Regional Qualifiers, all pilots. */
  wins: number;
  losses: number;
  ties: number;
  matchWinPct: number;
  pilots: number;
  events: number;
  day2s: number;
  top8s: number;
  titles: number;
  decks: LegendDeck[];
}
