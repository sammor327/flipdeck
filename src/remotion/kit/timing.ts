// Timing constants shared by explainer timelines and their scene chrome.
// Deliberately free of React/Remotion so pure timeline modules (and their unit
// tests) can import it without pulling in a renderer.

/** Frames a scene spends fading/drifting out at its tail. */
export const SCENE_OUT = 14;
