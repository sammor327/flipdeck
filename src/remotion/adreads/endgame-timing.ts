// Frame maths shared by the EndgameAdRead composition and its render script
// (scripts/adreads/render-endgame.ts), kept free of React/Remotion imports so
// the script can load it under plain Node.

export const ENDGAME_FPS = 30;
export const ENDGAME_W = 1920;
export const ENDGAME_H = 1080;

/** 57.63 s at 30 fps; the take drops one frame, which the CFR mezzanine duplicates. */
export const SOURCE_FRAMES = 1729;

/**
 * Head and tail trim, in source frames. Cas's eyes settle on the lens at 1.1 s
 * and the first word lands at 1.6 s (the mic is gated, so the audio before it
 * is digital silence); "check them out" ends at 55.7 s and Cas looks down at
 * 56.9 s. In = 1.2 s, out = 56.3 s (exclusive).
 */
export const TRIM_IN_F = 36;
export const TRIM_OUT_F = 1689;

export const ENDGAME_FRAMES = TRIM_OUT_F - TRIM_IN_F;
