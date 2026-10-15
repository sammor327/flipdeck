// The SHAPE of a First 40 carousel piece, plus the pure helpers that read it.
//
// Split from the builder for the same reason shape.ts is: the builder reaches
// the card catalog, which reaches the filesystem, and importing any VALUE from
// it into a Remotion component drags `fs` into the webpack bundle and kills the
// render. Compositions import only from here.

import type { CardGroup, GuideCard } from "./shape";

export interface F40Card extends GuideCard {
  /** Battlefield role, when this card is one of the three battlefields. */
  role?: string;
  /**
   * True when the vendored scan is already wider than tall. Battlefields come
   * portrait from the Registry (turned 90°) but landscape from the TCGplayer
   * CDN, so the renderer has to be told which ones still need rotating.
   */
  landscape?: boolean;
  /** The line of copy attached to this card, where it carries one. */
  note?: string;
}

export interface F40Point {
  title: string;
  body: string;
}

export interface F40Group {
  title: string;
  body: string;
  cards: F40Card[];
}

export interface First40Piece {
  slug: string;
  /** At-a-glance board: archetype, difficulty, three short strengths. */
  identity: { archetype: string; difficulty: string; short: string[]; speed?: string };
  /** Where the legend cut-out sits on the cover (see F40Cover in first40.ts). */
  cover: { file: string; height: string; left: string; top: string; flip?: boolean };
  /** "Zed" — what the piece is called. */
  name: string;
  /** "Master of Shadows". */
  epithet: string;
  legend: F40Card;
  champion: F40Card;
  domains: string[];
  hook: string | null;
  hookNeedsApproval: boolean;
  strengths: F40Point[];
  weaknesses: F40Point[];
  battlefields: F40Card[];
  core: F40Group[];
  deck: F40Group[];
  maybeboard: F40Card[];
  question: string | null;
  runes: [string, number][];
  /** The 40, grouped for the decklist slide. */
  list: { group: CardGroup; cards: F40Card[] }[];
  /** Main-deck count. The champion is the 40th card. */
  mainCount: number;
  price: {
    total: number;
    main: number;
    /** Legend + champion + battlefields — bought once, outside the deck. */
    fixtures: number;
    topCards: { card: string; qty: number; line: number }[];
    unpriced: string[];
  };
}

/**
 * Which slides this piece needs. Group counts differ per deck (Zed has five
 * "the deck" groups, Ambessa four), so the card-group slides paginate instead
 * of being a fixed list — a deck with more to say gets another slide rather
 * than a cramped one.
 */
export type F40SlideId =
  | "cover"
  | "identity"
  | "strengths"
  | "weaknesses"
  | "battlefields"
  | `core-${number}`
  | "list"
  | "list-visual"
  | "deck-rest"
  | `deck-${number}`
  | "maybeboard"
  | "outro";

/**
 * Card art aspect (716×1000 scans). The visual decklist sizes its grid from
 * this, so a longer list shrinks the cards instead of clipping the deck.
 */
export const CARD_ASPECT = 716 / 1000;

/**
 * Build cost as a BAND rather than a figure.
 *
 * Slide 2 used to print the exact market total ("$154"). Two problems with
 * that: it reads as a promise the moment a single card spikes, and it invites
 * the reader to audit a number whose job is only to say "roughly how much of a
 * commitment is this". A band survives normal price drift and still answers the
 * question.
 *
 * The boundaries are deliberately NOT round-number-pretty at the top. $150 was
 * the first choice and it split the Vendetta batch badly: Nasus came to $153.86
 * on the day, which is a $100-$150 deck by any honest reading but would have
 * been shown as "$150+". $175 puts the boundary in the gap between the cluster
 * (Akali $124, Ambessa $118, Nasus $154) and the genuinely expensive builds
 * (Zed $217, Renekton $288, Kennen $460).
 *
 * Still market price, not the cheapest listing: market is the recent-sales
 * average, so it is what a buyer actually pays, and the cheapest listing is
 * often unavailable in playset quantity.
 */
export function priceBand(total: number): string {
  if (total < 50) return "Under $50";
  if (total < 100) return "$50-$100";
  if (total < 175) return "$100-$175";
  return "$175+";
}

/**
 * Grid columns for the visual decklist: six is the designed look (18 distinct
 * names in three rows, matching the video's deck plate), and a longer list
 * gains columns rather than a fourth row.
 */
export function visualColumns(distinctNames: number): number {
  return Math.max(6, Math.ceil(distinctNames / 3));
}

/** Card groups per slide. Two fits a 1080×1350 slide with art and copy. */
export const GROUPS_PER_SLIDE = 2;

// ── Fitting card-group slides ───────────────────────────────────────────────
// A group slide stacks title, card art and body copy, and the amount of copy
// varies a lot between decks. Ambessa's core groups ran long enough that the
// last line printed over the FIRST 40 lockup. Rather than hand-tune each deck,
// the slide measures itself and shrinks: art first (it has the most slack),
// then body type.

const TITLE_HEIGHT = 37;
const BLOCK_GAP = 18;
const BODY_LINE = 1.34;
/** Mean glyph advance as a fraction of font size, measured off real renders. */
const CHAR_WIDTH = 0.575;

export function estimateLines(text: string, fontSize: number, width: number): number {
  const perLine = Math.max(1, Math.floor(width / (fontSize * CHAR_WIDTH)));
  return Math.max(1, Math.ceil(text.length / perLine));
}

/** Stacked height of the group blocks at a given art height and body size. */
export function groupsHeight(
  groups: { body: string }[],
  artHeight: number,
  bodySize: number,
  width: number
): number {
  return groups.reduce(
    (total, g) =>
      total +
      TITLE_HEIGHT +
      BLOCK_GAP +
      artHeight +
      BLOCK_GAP +
      estimateLines(g.body, bodySize, width) * bodySize * BODY_LINE,
    0
  );
}

export interface GroupFit {
  artHeight: number;
  bodySize: number;
}

/**
 * Largest art and type that still fit the slide. Art shrinks first because a
 * card scan reads fine a little smaller; body type only gives way once the art
 * is down to two thirds.
 */
export function fitGroups(
  groups: { body: string }[],
  opts: { width: number; available: number; maxArt: number; maxBody: number }
): GroupFit {
  const { width, available, maxArt, maxBody } = opts;
  for (let bodySize = maxBody; bodySize >= 20; bodySize -= 1) {
    for (let artHeight = maxArt; artHeight >= Math.round(maxArt * 0.66); artHeight -= 5) {
      if (groupsHeight(groups, artHeight, bodySize, width) <= available) return { artHeight, bodySize };
    }
  }
  return { artHeight: Math.round(maxArt * 0.66), bodySize: 20 };
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/**
 * Slides the posted carousel does NOT include.
 *
 * The owner's own edit of the first batch cut these three: the weaknesses read
 * as a downer mid-swipe, the text decklist is superseded by the visual one, and
 * the maybeboard is a deckbuilding aside rather than a "how to play" beat. They
 * still render on request (`--all-slides`), so nothing written is lost.
 */
export const OPTIONAL_SLIDES: F40SlideId[] = ["weaknesses", "list", "maybeboard", "strengths"];

/**
 * The ordered slide list for a piece. Defaults to the posted set; `all` adds
 * the optional slides back in their original positions.
 */
export function slidesFor(piece: First40Piece, all = false): F40SlideId[] {
  const core = chunk(piece.core, GROUPS_PER_SLIDE).map((_, i) => `core-${i}` as const);
  if (all) {
    const deck = chunk(piece.deck, GROUPS_PER_SLIDE).map((_, i) => `deck-${i}` as const);
    return [
      "cover",
      "identity",
      "strengths",
      "weaknesses",
      "battlefields",
      ...core,
      "list",
      "list-visual",
      ...deck,
      ...(piece.maybeboard.length ? (["maybeboard"] as const) : []),
      "outro",
    ];
  }
  // The posted order, rebuilt from the Akali post's per-slide likes (cover 57,
  // strengths 17, battlefields 16, core 7, list 13, deck 11/5/3, outro 16).
  // The payoff moves to slide 3 because the visual list was the only interior
  // slide that lifted, and the three text-heavy deck slides collapse into one
  // grid because they were the floor. Their copy moves to the caption.
  return ["cover", "identity", "list-visual", ...core, "battlefields", "deck-rest", "outro"];
}

/** The groups a paginated slide shows. */
export function groupsForSlide(piece: First40Piece, slide: F40SlideId): F40Group[] {
  const m = slide.match(/^(core|deck)-(\d+)$/);
  if (!m) return [];
  const source = m[1] === "core" ? piece.core : piece.deck;
  return chunk(source, GROUPS_PER_SLIDE)[Number(m[2])] ?? [];
}
