// Pure scene arithmetic for the Convergence #2 format explainer. Remotion-free
// (same rationale as src/remotion/timeline.ts) so the running order stays
// unit-testable without a renderer.

import { mixHex } from "../kit/color";
import { SCENE_OUT } from "../kit/timing";

export const CONV_FPS = 30;
export const CONV_W = 1080;
export const CONV_H = 1920;

// Both now live in ../kit and are shared with the 2v2 graphics set; re-exported
// so this module stays the single import site for the Convergence scenes.
export { mixHex, SCENE_OUT };

export type SceneId =
  | "title"
  | "field"
  | "swiss"
  | "advance"
  | "bracket"
  | "prizes"
  | "stacking"
  | "logistics";

/** Running order, in seconds. Total lands at 72.5s — inside the 30–90s brief. */
export const SCENE_SECONDS: { id: SceneId; seconds: number }[] = [
  { id: "title", seconds: 5 },
  { id: "field", seconds: 13 },
  { id: "swiss", seconds: 9.5 },
  { id: "advance", seconds: 9 },
  { id: "bracket", seconds: 10 },
  { id: "prizes", seconds: 11.5 },
  { id: "stacking", seconds: 6.5 },
  { id: "logistics", seconds: 8 },
];

export interface Scene {
  id: SceneId;
  from: number;
  duration: number;
}

/** Scene windows, laid end to end from frame 0. */
export function buildScenes(fps = CONV_FPS): Scene[] {
  let from = 0;
  return SCENE_SECONDS.map(({ id, seconds }) => {
    const duration = Math.round(seconds * fps);
    const scene = { id, from, duration };
    from += duration;
    return scene;
  });
}

export function totalFrames(fps = CONV_FPS): number {
  return buildScenes(fps).reduce((sum, s) => sum + s.duration, 0);
}

/**
 * Which 8×8 quadrant a cell of the 16×16 field grid belongs to, as a group
 * index 0–3 (A = top-left, B = top-right, C = bottom-left, D = bottom-right).
 */
export function groupOfCell(row: number, col: number, side = 16): number {
  const half = side / 2;
  return (row < half ? 0 : 2) + (col < half ? 0 : 1);
}
