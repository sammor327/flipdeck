// Pure timing math for the daily-movers video. Kept free of Remotion imports
// so the scene arithmetic is unit-testable without a renderer.

export const FPS = 30;
export const VIDEO_W = 1080;
export const VIDEO_H = 1920;
export const DURATION_FRAMES = 20 * FPS; // 20s hard budget

export const INTRO_FRAMES = 75; // 2.5s
export const OUTRO_FRAMES = 75; // 2.5s
/** Frames a card scene spends animating out at its end. */
export const SCENE_OUT_FRAMES = 15;

export interface SceneWindow {
  from: number;
  duration: number;
}

/**
 * The i-th card's slice of the mid-section. The 15s between intro and outro is
 * split evenly across however many movers there are (1–3), so the video is
 * always exactly 20s even on a thin day.
 */
export function cardScene(index: number, count: number): SceneWindow {
  const usable = DURATION_FRAMES - INTRO_FRAMES - OUTRO_FRAMES;
  const per = Math.floor(usable / Math.max(1, count));
  return { from: INTRO_FRAMES + index * per, duration: per };
}
