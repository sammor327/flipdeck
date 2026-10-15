// The SHAPE of the standalone 1920×1080 decklist plate, plus the pure layout
// math the web tool and the Remotion composition share.
//
// Browser-safe on purpose (see shape.ts for the cautionary tale): the page,
// the Player preview and the server render all import this, so nothing here
// may touch fs, the catalog, or the network. Cards arrive already resolved.
//
// The plate is a CARD-GRID (matching the owner's video deck plates): a big
// floating legend, battlefield art pills, a small champion, the main deck as
// a grid of card scans with quantity overlays, a sideboard slot rack, and
// rune icon counts. No text list, no wordmark, no title — the cards are the
// content.

import type { ParsedDeck } from "./parse";

/** A resolved card as the plate needs it — catalog facts, no editorial. */
export interface PlateCard {
  name: string;
  qty: number;
  energy: number | null;
  type: string | null;
  domains: string[];
  /** Vendored art filename under public/deck-cards, when art was fetched. */
  art: string | null;
}

export interface PlateProps {
  legend: PlateCard | null;
  champion: PlateCard | null;
  battlefields: PlateCard[];
  runes: [string, number][];
  main: PlateCard[];
  sideboard: PlateCard[];
  /** false renders the plate on a transparent canvas for compositing. */
  background: boolean;
  /** false omits the SIDEBOARD label + slot rack (main-board-only plates). */
  showSideboard: boolean;
  /**
   * true plays the build-in (legend slide, card cascade, strip rise) driven
   * by the Remotion frame — the live stream page's swap transition, which
   * drops it again once the build-in ends. Stills leave it unset and render
   * the settled state at frame 0, unchanged.
   */
  animate?: boolean;
}

/**
 * Main-grid column count. Six columns is the designed look (up to 18 distinct
 * names in three rows); a longer deck adds columns and shrinks cards rather
 * than clipping.
 */
export function gridColumns(distinctNames: number): number {
  return Math.max(6, Math.ceil(distinctNames / 3));
}

/** Sideboard rack length: the designed ten slots, or more when a list needs them. */
export function sideboardSlots(distinctNames: number): number {
  return Math.max(10, distinctNames);
}

// ── Plate geometry ───────────────────────────────────────────────────────────
// Every number is a 1920×1080 design pixel. Plate.tsx draws from these and the
// strip-fitting math below reads them, so the strip's numbers live here once.
// Sideways Studio's port of the plate (web/scenes/decklist/layout.js) carries
// the same set under the same names, so the two can be diffed line for line.

export const PLATE_W = 1920;
export const PLATE_H = 1080;
export const MARGIN = 32;
/** The bottom strip under legend/grid: battlefields, champion, sideboard, runes. */
export const STRIP_TOP = 892;
export const STRIP_H = PLATE_H - STRIP_TOP - MARGIN; // 156
export const STRIP_W = PLATE_W - MARGIN * 2; // 1856
/** Flex gap between the strip's items. */
export const STRIP_GAP = 8;
/** The vertical BATTLEFIELDS / CHAMPION / SIDEBOARD label slices. */
export const RAIL_W = 36;

export const PILL_W = 330;
export const PILL_H = 44;
/**
 * Inside a pill: two borders, the left pad, the art sliver, the gap to the
 * name and the right pad. What is left is the name's run.
 */
export const PILL_NAME_W = PILL_W - 2 * 2 - 6 - 56 - 12 - 16; // 236
export const PILL_FONT = 19;
export const PILL_TRACKING = 1;
export const PILL_WEIGHT = 800;
/** The smallest a name goes before the ellipsis takes over. */
export const PILL_MIN_FONT = 11;

export const CHAMPION_W = 104;
export const SLOT_W = 92;
export const SLOT_GAP = 8;

export const RUNE_ICON = 66;
/** Icon to its count. */
export const RUNE_GAP = 10;
/** Between domains. */
export const RUNES_GAP = 20;
export const RUNE_FONT = 78;
export const RUNE_WEIGHT = 800;
export const RUNE_MIN_SCALE = 0.5;

// ── Fitting the strip ────────────────────────────────────────────────────────
// Two things in the strip are text, so their width depends on the face: the
// battlefield names and the rune counts. Both shrink to fit instead of
// clipping or running off the plate. The composition measures them with a
// canvas gauge in the plate's own font; these take the measured design-pixel
// widths, so the arithmetic runs in the unit tests without a browser.

/**
 * Measured text counts as a little wider than it is, so a gauge that
 * disagrees with the renderer by a pixel or two still lands inside.
 */
export const FIT_SLACK = 1.02;

/** The factor that fits `need` into `room`: 1 when it already fits, never below `floor`. */
export function fitScale(need: number, room: number, floor: number): number {
  if (need * FIT_SLACK <= room) return 1;
  return Math.max(floor, room / (need * FIT_SLACK));
}

/**
 * A battlefield name's font-and-tracking factor: 19px when the name fits the
 * pill's run, smaller until it does, and no smaller than 11px, where the
 * ellipsis takes over. `width` is the name measured at PILL_FONT with
 * PILL_TRACKING; a gauge that could not measure reports 0 and the designed
 * size stands.
 */
export function pillNameScale(width: number): number {
  return fitScale(width, PILL_NAME_W, PILL_MIN_FONT / PILL_FONT);
}

/**
 * What the strip leaves for the rune counts: everything its fixed-width items
 * (rails, pills, champion, rack) and the gaps between them do not take. The
 * two spacer divs give their width back first, so they count as zero.
 */
export function runeRoom(showSideboard: boolean, sideboardDistinct = 0): number {
  const items = [RAIL_W, PILL_W, 0, RAIL_W, CHAMPION_W];
  if (showSideboard) {
    const slots = sideboardSlots(sideboardDistinct);
    items.push(0, RAIL_W, slots * SLOT_W + (slots - 1) * SLOT_GAP);
  }
  // One gap after every item, the last of them before the runes.
  return STRIP_W - items.reduce((a, b) => a + b, 0) - items.length * STRIP_GAP;
}

/**
 * The rune block's natural width: every domain's icon, gap and measured count,
 * with the gaps between domains. `widths` are the counts measured at RUNE_FONT.
 */
export function runeNeed(widths: number[]): number {
  if (!widths.length) return 0;
  return widths.reduce((w, d) => w + RUNE_ICON + RUNE_GAP + d, 0) + RUNES_GAP * (widths.length - 1);
}

/**
 * The rune block's factor: icons, counts and gaps shrink together once the
 * counts would run past the strip, which a two-digit count (10/2, 11/1) or a
 * third domain does beside a full sideboard rack.
 */
export function runeScale(widths: number[], room: number): number {
  if (!widths.length) return 1;
  return fitScale(runeNeed(widths), room, RUNE_MIN_SCALE);
}

// ── Live build-in timing ─────────────────────────────────────────────────────
// Only the live stream page animates (props.animate); stills render the
// settled state at frame 0. Delays are frames at PLATE_FPS.

export const PLATE_FPS = 30;

/**
 * Settle time after the last spring starts. Remotion's spring({ damping: 200 })
 * with its default mass 1 / stiffness 100 has damping ratio 10, so it takes
 * the critically damped branch, 1 - e^(-10t)(1 + 10t): 99.95% there after 1s.
 */
export const PLATE_SETTLE_FRAMES = PLATE_FPS;

/** When each element's spring starts, in frames. */
export function plateIntroDelays(mainCount: number, runeCount: number) {
  // The strip enters after the last grid card starts; the runes pop in last.
  const strip = 12 + mainCount * 2 + 4;
  return {
    legend: 0,
    cards: Array.from({ length: mainCount }, (_, i) => 12 + i * 2),
    strip,
    runes: Array.from({ length: runeCount }, (_, i) => strip + 10 + i * 4),
  };
}

/**
 * Build-in length in frames: the latest spring start plus the settle time, so
 * the final frame (duration - 1) is fully settled. Computed per deck rather
 * than fixed, because a long list starts the runes late: a fixed 90-frame
 * window froze them part-faded from ~20 names and invisible from 30.
 */
export function plateIntroFrames(mainCount: number, runeCount: number): number {
  const d = plateIntroDelays(mainCount, runeCount);
  const lastStart = Math.max(d.legend, d.strip, ...d.cards, ...d.runes);
  return lastStart + PLATE_SETTLE_FRAMES + 1;
}

// ── Building plate props from a parsed deck ──────────────────────────────────

/**
 * One mapping from parsed deck + resolution results to plate props, shared by
 * the web page and the bulk CSV renderer so the two can never disagree. An
 * unresolved name still renders — as a named panel with no art — because the
 * caller decides whether misses block (the page) or just get reported (batch).
 */
export function plateFromParsed(
  deck: ParsedDeck,
  resolved: (name: string) => ResolvedCard | null | undefined,
  opts: { background: boolean; showSideboard: boolean }
): PlateProps {
  const toPlate = (name: string, qty: number): PlateCard => {
    const hit = resolved(name);
    return hit
      ? { name: hit.name, qty, energy: hit.energy, type: hit.type, domains: hit.domains, art: hit.art }
      : { name, qty, energy: null, type: null, domains: [], art: null };
  };
  return {
    legend: deck.legend ? toPlate(deck.legend, 1) : null,
    champion: deck.champion ? toPlate(deck.champion, 1) : null,
    battlefields: deck.battlefields.map((b) => toPlate(b, 1)),
    runes: deck.runes,
    main: deck.main.map((e) => toPlate(e.name, e.qty)),
    sideboard: deck.sideboard.map((e) => toPlate(e.name, e.qty)),
    background: opts.background,
    showSideboard: opts.showSideboard,
  };
}

// ── The resolve API's wire shape ─────────────────────────────────────────────
// Declared here rather than in the route file so the client page can import
// the types without pulling the route's fs imports into the browser bundle.

/** One resolved name: catalog facts plus the vendored art filename, if any. */
export interface ResolvedCard {
  name: string;
  cardId: string | null;
  type: string | null;
  energy: number | null;
  domains: string[];
  art: string | null;
}

export interface ResolveResponse {
  /** Keyed by the requested name; null when the catalog doesn't know it. */
  cards: Record<string, ResolvedCard | null>;
  /** For unresolved names only: closest catalog names, best first. */
  suggestions: Record<string, string[]>;
}
