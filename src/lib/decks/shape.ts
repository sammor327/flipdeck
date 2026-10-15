// The SHAPE of a beginner deck guide, plus the pure helpers that read it.
//
// Split out from guide.ts deliberately: the builder there reaches the card
// catalog, which reaches the filesystem, and the Remotion components only need
// the types and a couple of pure functions. Importing a value from the builder
// dragged `fs` into the browser bundle and broke the render — so anything the
// compositions touch lives here instead.

import type { DeckKeyword } from "./keywords";

/** Main-deck grouping for the decklist slide, in the order it reads best. */
export const GROUP_ORDER = ["Champion Unit", "Unit", "Spell", "Gear", "Battlefield", "Other"] as const;
export type CardGroup = (typeof GROUP_ORDER)[number];

export function groupOf(type: string | null): CardGroup {
  if (!type) return "Other";
  if (type.startsWith("Champion")) return "Champion Unit";
  // Signature spells/gear read as Spells and Gear to a new player; the
  // distinction is about deckbuilding legality, not about how they play.
  if (type.startsWith("Signature")) return type.includes("Gear") ? "Gear" : "Spell";
  const head = type.split(";")[0] as CardGroup;
  return (GROUP_ORDER as readonly string[]).includes(head) ? head : "Other";
}

export interface GuideCard {
  card: string;
  qty: number;
  cardId: string | null;
  type: string | null;
  energy: number | null;
  power: number | null;
  might: number | null;
  domains: string[];
  text: string | null;
  /** Vendored art filename under public/deck-cards, extension included. */
  art: string | null;
  /** Cheapest market price for one copy, USD. */
  each: number | null;
}

export interface CurveBucket {
  /** Energy cost; the top bucket is inclusive of everything above it. */
  cost: number;
  cards: number;
  label: string;
}

export interface BeginnerPiece {
  slug: string;
  name: string;
  /** Editorial one-liner: what kind of deck this is. */
  tagline: string | null;
  /** Editorial: "Easy" / "Medium" / "Tricky" — set expectations up front. */
  difficulty: string | null;
  domains: string[];
  legend: GuideCard;
  /** Editorial: the legend's ability in plain English. */
  legendPlain: string | null;
  champion: GuideCard;
  battlefields: GuideCard[];
  runes: [string, number][];
  /** Editorial: how the deck wins, as numbered steps. */
  plan: string[];
  curve: CurveBucket[];
  /** Editorial-selected cards to show art for, with a beginner note each. */
  keyCards: (GuideCard & { note: string | null })[];
  list: { group: CardGroup; cards: GuideCard[] }[];
  sideboard: GuideCard[];
  keywords: DeckKeyword[];
  /** Editorial: what to do in your first game. */
  tips: string[];
  price: {
    total: number;
    main: number;
    sideboard: number;
    /** Battlefields, champion and legend — bought once, outside the 40. */
    fixtures: number;
    topCards: { card: string; qty: number; line: number }[];
    /** Cards with no price on the market yet (e.g. an unreleased set). */
    unpriced: string[];
  };
  /** Main-deck card count, so a miscount is visible rather than hidden. */
  mainCount: number;
}

/** Energy costs bucketed 1..6+, which is the whole useful range in Riftbound. */
export function buildCurve(cards: GuideCard[], top = 6): CurveBucket[] {
  const buckets = new Map<number, number>();
  for (const c of cards) {
    const cost = Math.min(top, Math.max(0, c.energy ?? 0));
    buckets.set(cost, (buckets.get(cost) ?? 0) + c.qty);
  }
  const lowest = Math.min(...[...buckets.keys()], 1);
  const out: CurveBucket[] = [];
  for (let cost = lowest; cost <= top; cost += 1) {
    out.push({ cost, cards: buckets.get(cost) ?? 0, label: cost === top ? `${top}+` : String(cost) });
  }
  return out;
}

/** Mean energy cost of the main deck — the one number that says "fast" or "slow". */
export function averageCost(cards: GuideCard[]): number {
  const total = cards.reduce((t, c) => t + c.qty, 0);
  if (total === 0) return 0;
  return cards.reduce((t, c) => t + (c.energy ?? 0) * c.qty, 0) / total;
}
