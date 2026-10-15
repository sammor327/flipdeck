// Slide manifest and video beat sheet for beginner deck guides. Remotion-free
// so the unit tests can assert the 60-second budget without a renderer.

export const CAROUSEL_W = 1080;
/** Instagram's 4:5 portrait — the tallest a feed carousel is allowed to be. */
export const CAROUSEL_H = 1350;

export const SHORT_W = 1080;
export const SHORT_H = 1920;
export const SHORT_FPS = 30;
/** The brief: a quick sixty-second explainer. */
export const SHORT_SECONDS = 60;

/**
 * Slide order is a teaching order: what the deck is, what your legend does,
 * how it wins, how fast it is, the cards that carry it, the list itself, the
 * pieces around the list, the vocabulary, the cost, and what to do first.
 */
export const SLIDES = [
  "cover",
  "legend",
  "plan",
  "curve",
  "keys-1",
  "keys-2",
  "list",
  "support",
  "keywords",
  "price",
  "tips",
] as const;
export type SlideId = (typeof SLIDES)[number];

export interface Beat {
  id: string;
  seconds: number;
  /** Index into the piece's keyCards, for the four card beats. */
  keyIndex?: number;
}

export const BEATS: Beat[] = [
  { id: "hook", seconds: 5 },
  { id: "legend", seconds: 8 },
  { id: "plan", seconds: 10 },
  { id: "key-0", seconds: 5, keyIndex: 0 },
  { id: "key-1", seconds: 5, keyIndex: 1 },
  { id: "key-2", seconds: 5, keyIndex: 2 },
  { id: "key-3", seconds: 5, keyIndex: 3 },
  { id: "list", seconds: 8 },
  { id: "outro", seconds: 9 },
];

export function beatFrames(beat: Beat): number {
  return Math.round(beat.seconds * SHORT_FPS);
}

/** Frame the nth beat starts on. */
export function beatStart(index: number): number {
  return BEATS.slice(0, index).reduce((t, b) => t + beatFrames(b), 0);
}

export function shortFrames(): number {
  return BEATS.reduce((t, b) => t + beatFrames(b), 0);
}

/**
 * Frames a beat starts BEFORE the previous one has finished fading out.
 *
 * Without it, a beat's exit fade reaches zero on its last frame and the next
 * beat's rise-in starts from zero on its first — which rendered as four fully
 * black frames at every boundary, i.e. eight visible flashes across the sixty
 * seconds. Overlapping the sequences turns each boundary into a cross-fade.
 */
export const BEAT_OVERLAP = 10;

/**
 * Where a beat's Sequence sits on the timeline. The first beat has nothing to
 * cross-fade from, and every beat still ENDS on its nominal frame — so the
 * overlap costs no runtime and the piece is still exactly 60 seconds.
 */
export function sequenceWindow(index: number): { from: number; durationInFrames: number } {
  const nominal = beatStart(index);
  const overlap = index === 0 ? 0 : Math.min(BEAT_OVERLAP, nominal);
  return { from: nominal - overlap, durationInFrames: beatFrames(BEATS[index]) + overlap };
}

/**
 * Frame a carousel slide is sampled at. Slides are rendered as stills from an
 * animated composition, so the sample has to be past every rise-in.
 */
export const SETTLED_FRAME = 45;
export const CAROUSEL_FRAMES = 60;
