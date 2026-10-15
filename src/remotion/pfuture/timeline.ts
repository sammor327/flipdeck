// Pure arithmetic for the Promising Future graphics set. Remotion-free (same
// rationale as src/remotion/twos/timeline.ts) so the manifest and the article's
// order claims stay unit-testable without a renderer.
import { SCENE_OUT } from "../kit/timing";
import type { ChainItemSpec, SeatId } from "./props";

export const PF_FPS = 30;

/** Primary aspect: cutaways for a landscape YouTube video, stills for overlays. */
export const PF_W = 1920;
export const PF_H = 1080;

/** Same components, portrait cut. */
export const PF_PORTRAIT_W = 1080;
export const PF_PORTRAIT_H = 1920;

export { SCENE_OUT };

/** Frames between a graphic's last landing element and its exit fade. */
export const SETTLE_PAD = 8;

export type GraphicId =
  | "title"
  | "errata"
  | "who"
  | "six-steps"
  | "reveal"
  | "build-chain"
  | "triggers"
  | "finalize-resolve"
  | "both-spells"
  | "both-units"
  | "unit-then-spell"
  | "spell-then-unit"
  | "example-lux"
  | "example-salvage"
  | "example-prefect"
  | "example-star"
  | "strategy"
  | "tldr"
  | "faq"
  | "nightmare";

export type Section = "preface" | "chain" | "scenarios" | "examples" | "wrap";

export interface GraphicSpec {
  id: GraphicId;
  section: Section;
  /** Shown in Remotion Studio and used for output filenames. */
  label: string;
  seconds: number;
  /** Override the settled-frame formula when a graphic's best still is earlier. */
  stillFrame?: number;
}

/** The running order — one independent composition per entry. */
export const GRAPHICS: GraphicSpec[] = [
  { id: "title", section: "preface", label: "Title", seconds: 6 },
  { id: "errata", section: "preface", label: "The errata", seconds: 9 },
  { id: "who", section: "preface", label: "Who's who", seconds: 10 },

  { id: "six-steps", section: "chain", label: "The six steps", seconds: 14 },
  { id: "reveal", section: "chain", label: "Banishing is revealing", seconds: 9 },
  { id: "build-chain", section: "chain", label: "Build the chain", seconds: 11 },
  { id: "triggers", section: "chain", label: "Triggers stack on top", seconds: 9 },
  { id: "finalize-resolve", section: "chain", label: "Finalize vs resolve", seconds: 11 },

  { id: "both-spells", section: "scenarios", label: "Both spells", seconds: 11 },
  { id: "both-units", section: "scenarios", label: "Both units/gear", seconds: 12 },
  { id: "unit-then-spell", section: "scenarios", label: "Unit then spell", seconds: 12 },
  { id: "spell-then-unit", section: "scenarios", label: "Spell then unit", seconds: 12 },

  { id: "example-lux", section: "examples", label: "Example: Lux", seconds: 14 },
  { id: "example-salvage", section: "examples", label: "Example: Aurora vs Salvage", seconds: 12 },
  { id: "example-prefect", section: "examples", label: "Example: Ravenbloom Prefect", seconds: 12 },
  { id: "example-star", section: "examples", label: "Example: Double Star-Crossed", seconds: 13 },

  { id: "strategy", section: "wrap", label: "Strategy", seconds: 12 },
  { id: "tldr", section: "wrap", label: "Tl;dr", seconds: 12 },
  { id: "faq", section: "wrap", label: "FAQ", seconds: 12 },
  { id: "nightmare", section: "wrap", label: "Super tl;dr", seconds: 6 },
];

export function frames(spec: GraphicSpec, fps = PF_FPS): number {
  return Math.round(spec.seconds * fps);
}

/** The frame a still export samples: past every rise-in, before the exit fade. */
export function settledFrame(spec: GraphicSpec, fps = PF_FPS): number {
  return spec.stillFrame ?? frames(spec, fps) - SCENE_OUT - SETTLE_PAD;
}

export function graphicById(id: GraphicId): GraphicSpec {
  const spec = GRAPHICS.find((g) => g.id === id);
  if (!spec) throw new Error(`unknown Promising Future graphic: ${id}`);
  return spec;
}

// ── Order arithmetic — the article's central claims ─────────────────────────

/**
 * Reveal order IS turn order: the Turn Player banishes (and thereby reveals)
 * first, then everyone follows around the table.
 */
export function revealOrder(turnOrder: SeatId[]): SeatId[] {
  return [...turnOrder];
}

/**
 * Play order starts with the NEXT player: turn order rotated left by one, so
 * the Turn Player's card is played last and sits on top of the pending pile.
 * 1v1 [A,B] → [B,A] · 2v2 [A1,B1,A2,B2] → [B1,A2,B2,A1] · FFA → [B,C,D,A].
 */
export function playOrder(turnOrder: SeatId[]): SeatId[] {
  return [...turnOrder.slice(1), turnOrder[0]];
}

/** The pending pile after step 3, bottom → top — the article's `[B~, A~]`. */
export function pendingPile(turnOrder: SeatId[]): ChainItemSpec[] {
  return playOrder(turnOrder).map((seat) => ({
    owner: seat,
    label: `${seat}'s pick`,
    kind: "card",
    pending: true,
  }));
}

/** Finalization visits the chain bottom → top: array order as written. */
export function finalizeOrder<T>(items: T[]): T[] {
  return [...items];
}

/** Resolution visits the chain top → bottom: the reverse. */
export function resolveOrder<T>(items: T[]): T[] {
  return [...items].reverse();
}
