// Pure arithmetic for the 2v2 graphics set. Remotion-free (same rationale as
// src/remotion/timeline.ts) so the manifest, the reel running order and the
// turn-order claim stay unit-testable without a renderer.
import { SCENE_OUT } from "../kit/timing";
import type { Seat } from "./props";

export const TWOS_FPS = 30;

/** Primary aspect: these are cutaways for a landscape YouTube video. */
export const TWOS_W = 1920;
export const TWOS_H = 1080;

/** Same components, portrait cut — for Shorts and vertical clips. */
export const TWOS_PORTRAIT_W = 1080;
export const TWOS_PORTRAIT_H = 1920;

export { SCENE_OUT };

/** Frames between a graphic's last landing element and its exit fade. Keeps a
 *  still export clear of both the animation and the tail. */
export const SETTLE_PAD = 8;

export type GraphicId =
  | "title"
  | "cheat-sheet"
  | "what-you-need"
  | "three-battlefields"
  | "play-to-11"
  | "setup"
  | "turn-order"
  | "first-turn"
  | "open-info"
  | "teammate-priority"
  | "scoring-dq"
  | "friendly-vs-your"
  | "control-not-shared"
  | "winning-point"
  | "adc-support"
  | "yi-yasuo"
  | "support-menu"
  | "pairings"
  | "double-down"
  | "we-ball"
  | "tips";

/** Which stretch of the script a graphic cuts away from. */
export type Section = "intro" | "rules" | "deckbuilding" | "tips";

export interface GraphicSpec {
  id: GraphicId;
  section: Section;
  /** Shown in Remotion Studio and used for output filenames. */
  label: string;
  seconds: number;
  /** Override the settled-frame formula when a graphic's best still is earlier. */
  stillFrame?: number;
}

/**
 * The running order. Each entry is an independent composition *and* a segment
 * of the stitched reel, so a graphic can be dropped over the talking head on
 * its own or the whole set can be watched end to end.
 */
export const GRAPHICS: GraphicSpec[] = [
  { id: "title", section: "intro", label: "Title", seconds: 6 },
  { id: "cheat-sheet", section: "intro", label: "1v1 vs 2v2 cheat sheet", seconds: 12 },
  { id: "what-you-need", section: "intro", label: "What you need", seconds: 8 },

  { id: "three-battlefields", section: "rules", label: "Three battlefields", seconds: 10 },
  { id: "play-to-11", section: "rules", label: "Play to 11", seconds: 9 },
  { id: "setup", section: "rules", label: "How to start", seconds: 13 },
  { id: "turn-order", section: "rules", label: "Turn order", seconds: 11 },
  { id: "first-turn", section: "rules", label: "First and last turn", seconds: 8 },
  { id: "open-info", section: "rules", label: "Open information", seconds: 7 },
  { id: "teammate-priority", section: "rules", label: "Playing on your teammate's turn", seconds: 11 },
  { id: "scoring-dq", section: "rules", label: "Scoring disqualification", seconds: 10 },
  { id: "friendly-vs-your", section: "rules", label: "Friendly vs Your", seconds: 11 },
  { id: "control-not-shared", section: "rules", label: "Control is not shared", seconds: 10 },
  { id: "winning-point", section: "rules", label: "The winning point", seconds: 12 },

  { id: "adc-support", section: "deckbuilding", label: "Carry + support", seconds: 10 },
  { id: "yi-yasuo", section: "deckbuilding", label: "Yi + Yasuo", seconds: 14 },
  { id: "support-menu", section: "deckbuilding", label: "Support menu", seconds: 12 },
  { id: "pairings", section: "deckbuilding", label: "Carry pairings", seconds: 11 },
  { id: "double-down", section: "deckbuilding", label: "Double down", seconds: 12 },
  { id: "we-ball", section: "deckbuilding", label: "We ball", seconds: 7 },

  { id: "tips", section: "tips", label: "Tips and tricks", seconds: 14 },
];

export function frames(spec: GraphicSpec, fps = TWOS_FPS): number {
  return Math.round(spec.seconds * fps);
}

/**
 * The frame a still export samples: past every rise-in, before the exit fade.
 */
export function settledFrame(spec: GraphicSpec, fps = TWOS_FPS): number {
  return spec.stillFrame ?? frames(spec, fps) - SCENE_OUT - SETTLE_PAD;
}

export function graphicById(id: GraphicId): GraphicSpec {
  const spec = GRAPHICS.find((g) => g.id === id);
  if (!spec) throw new Error(`unknown 2v2 graphic: ${id}`);
  return spec;
}

export interface ReelSegment extends GraphicSpec {
  from: number;
  duration: number;
}

/** The graphics laid end to end from frame 0 — the stitched reel. */
export function buildReel(fps = TWOS_FPS): ReelSegment[] {
  let from = 0;
  return GRAPHICS.map((spec) => {
    const duration = frames(spec, fps);
    const segment = { ...spec, from, duration };
    from += duration;
    return segment;
  });
}

export function reelFrames(fps = TWOS_FPS): number {
  return GRAPHICS.reduce((sum, g) => sum + frames(g, fps), 0);
}

// ── Turn order ──────────────────────────────────────────────────────────────

/** Whose turn it is on the nth turn of the game, counting from 0. */
export function seatAt(seats: Seat[], n: number): Seat {
  return seats[((n % seats.length) + seats.length) % seats.length];
}

export function seatLabel(seat: Seat): string {
  return `TEAM ${seat.team} ${seat.slot}`;
}

/**
 * The script's central turn-order claim: no team ever takes two turns in a
 * row. Checked around the wrap, since the sequence loops.
 */
export function alternatesTeams(seats: Seat[]): boolean {
  return seats.every((seat, i) => seat.team !== seatAt(seats, i + 1).team);
}
