// Pure arithmetic and the running order for the Cube graphics set. Remotion-free
// (same rationale as the 2v2 set) so every claim the script makes about the box
// stays unit-testable without a renderer.
import { SCENE_OUT } from "../kit/timing";
import {
  DOMAINS,
  DOMAIN_THEMES,
  LEGEND_PAIRS,
  PER_DOMAIN,
  RUNES_PER_TYPE,
  SECTIONS,
  THEMES,
  type Domain,
  type Theme,
} from "./props";

export const CUBE_FPS = 30;

/** Primary aspect: cutaways for a landscape YouTube explainer. */
export const CUBE_W = 1920;
export const CUBE_H = 1080;

/** Same components, portrait cut — for the FAQ Shorts. */
export const CUBE_PORTRAIT_W = 1080;
export const CUBE_PORTRAIT_H = 1920;

export { SCENE_OUT };

/** Frames between the last landing element and the exit fade. */
export const SETTLE_PAD = 8;

// ── The box ─────────────────────────────────────────────────────────────────

/** Cards that can appear in an "assorted" pack slot: domain cards + signatures. */
export const ASSORTED_POOL = DOMAINS.length * PER_DOMAIN + SECTIONS.signature;

/** Everything in the box, runes excluded — they are a shared pool, not drafted. */
export const CUBE_TOTAL = ASSORTED_POOL + SECTIONS.legend + SECTIONS.battlefield;

export const TOTAL_RUNES = RUNES_PER_TYPE * DOMAINS.length;

/** The pack recipe. Fifteen cards, every pack, in fixed proportions. */
export const PACK = { assorted: 12, legend: 1, battlefield: 2 } as const;

export function packSize(): number {
  return PACK.assorted + PACK.legend + PACK.battlefield;
}

/** Legend slots with a card in them — twenty-seven of thirty after Vendetta. */
export function filledLegends(): number {
  return LEGEND_PAIRS.reduce((n, pair) => n + pair.legends.filter(Boolean).length, 0);
}

export function openLegendSlots(): number {
  return SECTIONS.legend - filledLegends();
}

// ── Pod plans ───────────────────────────────────────────────────────────────

export interface Supply {
  /** Cards of this kind dealt across the whole draft. */
  dealt: number;
  /** Cards of this kind the table actually needs to build decks. */
  need: number;
}

export interface PodPlan {
  players: number;
  packs: number;
  assorted: Supply;
  legends: Supply;
  battlefields: Supply;
  /** Assorted cards that never leave the box — the deliberate slack. */
  unopened: number;
}

/** Packs per player. Three, in every pod size — only the count changes. */
export const PACKS_PER_PLAYER = 3;

/**
 * What a pod of `players` actually puts on the table. This is the block the
 * Breakdown sheet calls Draft Outcomes; deriving it means a graphic and the
 * sheet cannot disagree.
 */
export function planPod(players: number, deckMain: number, deckBattlefields: number): PodPlan {
  const packs = players * PACKS_PER_PLAYER;
  const assortedDealt = packs * PACK.assorted;
  return {
    players,
    packs,
    assorted: { dealt: assortedDealt, need: players * deckMain },
    legends: { dealt: packs * PACK.legend, need: players },
    battlefields: { dealt: packs * PACK.battlefield, need: players * deckBattlefields },
    unopened: ASSORTED_POOL - assortedDealt,
  };
}

export function excess(s: Supply): number {
  return s.dealt - s.need;
}

/** Pod sizes the set draws. Eight is the design target; four is the floor. */
export const POD_SIZES = [8, 6, 4] as const;

// ── Themes ──────────────────────────────────────────────────────────────────

/**
 * Which domains carry a theme — derived from DOMAIN_THEMES rather than
 * transcribed, so the Breakdown sheet's two views of the same map can be
 * checked against each other in the test.
 */
export function domainsForTheme(theme: Theme): Domain[] {
  return DOMAINS.filter((d) => DOMAIN_THEMES[d].includes(theme));
}

export function themeSpread(): { theme: Theme; domains: Domain[] }[] {
  return THEMES.map((theme) => ({ theme, domains: domainsForTheme(theme) }));
}

/**
 * Themes both halves of a legend pairing support. The set's central claim is
 * that this is never empty — no legend in the box opens into a dead deck.
 */
export function sharedThemes(a: Domain, b: Domain): Theme[] {
  return DOMAIN_THEMES[a].filter((t) => DOMAIN_THEMES[b].includes(t));
}

// ── Running order ───────────────────────────────────────────────────────────

export type GraphicId =
  | "title"
  | "composition"
  | "singleton"
  | "pack-recipe"
  | "draft-flow"
  | "deck-build"
  | "domain-identity"
  | "pod-sizes"
  | "theme-grid"
  | "theme-overlap"
  | "excess"
  | "legend-grid"
  | "change-log"
  | "change-note"
  | "guide-fury"
  | "guide-calm"
  | "guide-mind"
  | "guide-body"
  | "guide-chaos"
  | "guide-order"
  | "cta";

/** Which script beat a graphic cuts away from. "guide" is the supplementary
 *  per-domain set — usable anywhere the script names a domain. */
export type Section = "lead" | "body1" | "body2" | "body3" | "guide" | "cta";

export interface GraphicSpec {
  id: GraphicId;
  section: Section;
  /** Shown in Remotion Studio and used for output filenames. */
  label: string;
  /** The script line it lands under. */
  cue: string;
  seconds: number;
  /** Override the settled-frame formula when the best still is earlier. */
  stillFrame?: number;
}

export const GRAPHICS: GraphicSpec[] = [
  { id: "title", section: "lead", label: "Title", cue: "Hook / cold open", seconds: 6 },

  { id: "composition", section: "body1", label: "What's in the box", cue: "450 cards, six domains", seconds: 13 },
  { id: "singleton", section: "body1", label: "Singleton", cue: "One copy of each card", seconds: 9 },

  { id: "pack-recipe", section: "body2", label: "The pack recipe", cue: "12 assorted, 1 legend, 2 battlefields", seconds: 10 },
  { id: "draft-flow", section: "body2", label: "How the draft runs", cue: "Pick one, pass the rest", seconds: 10 },
  { id: "deck-build", section: "body2", label: "What you build", cue: "25 main, 12 runes, 3 battlefields", seconds: 11 },
  { id: "domain-identity", section: "body2", label: "You get a splash", cue: "Domain identity in Limited", seconds: 10 },
  { id: "pod-sizes", section: "body2", label: "Pod sizes", cue: "Eight, six, four players", seconds: 10 },

  { id: "theme-grid", section: "body3", label: "The theme grid", cue: "Twelve themes across six domains", seconds: 14 },
  { id: "theme-overlap", section: "body3", label: "Every pairing overlaps", cue: "No legend opens into a dead deck", seconds: 12 },
  { id: "excess", section: "body3", label: "The excess", cue: "72 cards never leave the box", seconds: 12 },
  { id: "legend-grid", section: "body3", label: "Fifteen pairings", cue: "The three open slots", seconds: 13 },
  { id: "change-log", section: "body3", label: "The change log", cue: "Unleashed vs Vendetta", seconds: 11 },
  { id: "change-note", section: "body3", label: "How to cut a card", cue: "The Lillia note", seconds: 11 },

  { id: "guide-fury", section: "guide", label: "Domain guide: Fury", cue: "Wherever the script lands on Fury", seconds: 12 },
  { id: "guide-calm", section: "guide", label: "Domain guide: Calm", cue: "Wherever the script lands on Calm", seconds: 12 },
  { id: "guide-mind", section: "guide", label: "Domain guide: Mind", cue: "Wherever the script lands on Mind", seconds: 12 },
  { id: "guide-body", section: "guide", label: "Domain guide: Body", cue: "Wherever the script lands on Body", seconds: 12 },
  { id: "guide-chaos", section: "guide", label: "Domain guide: Chaos", cue: "Wherever the script lands on Chaos", seconds: 12 },
  { id: "guide-order", section: "guide", label: "Domain guide: Order", cue: "Wherever the script lands on Order", seconds: 12 },

  { id: "cta", section: "cta", label: "Build it", cue: "Copy the sheet, go break it", seconds: 7 },
];

export function frames(spec: GraphicSpec, fps = CUBE_FPS): number {
  return Math.round(spec.seconds * fps);
}

/** The frame a still export samples: past every rise-in, before the exit fade. */
export function settledFrame(spec: GraphicSpec, fps = CUBE_FPS): number {
  return spec.stillFrame ?? frames(spec, fps) - SCENE_OUT - SETTLE_PAD;
}

export function graphicById(id: GraphicId): GraphicSpec {
  const spec = GRAPHICS.find((g) => g.id === id);
  if (!spec) throw new Error(`unknown cube graphic: ${id}`);
  return spec;
}

export interface ReelSegment extends GraphicSpec {
  from: number;
  duration: number;
}

export function buildReel(fps = CUBE_FPS): ReelSegment[] {
  let from = 0;
  return GRAPHICS.map((spec) => {
    const duration = frames(spec, fps);
    const segment = { ...spec, from, duration };
    from += duration;
    return segment;
  });
}

export function reelFrames(fps = CUBE_FPS): number {
  return GRAPHICS.reduce((sum, g) => sum + frames(g, fps), 0);
}
