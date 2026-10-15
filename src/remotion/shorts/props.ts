// Prop types + studio sample for the Vendetta card-rating short. Kept free of
// Remotion imports (same rationale as timeline.ts).
import type { Caption } from "@remotion/captions";

export const SHORT_FPS = 60;
export const SHORT_W = 1080;
export const SHORT_H = 1920;

export interface CardShortProps {
  /** staticFile()-relative mezzanine clip, e.g. "shorts-src/ven-023-endless-riches.mp4" */
  clipSrc: string;
  /** staticFile()-relative card PNG */
  cardSrc: string;
  cardName: string;
  /** 1–5 from the ratings CSV */
  rating: number;
  durationSec: number;
  /** Word tokens, ms-relative to the start of the short */
  captions: Caption[];
  /**
   * Render the floating card + rating badge. Off by default: the pre-formatted
   * domain videos already composite the card, star rating, and TES branding
   * into the frame, so overlaying ours would duplicate all three.
   */
  showCardOverlay?: boolean;
  /** Vertical center of the caption block (default 690 — lower facecam area) */
  captionY?: number;
  /** Champion renders that fly in over the card when their name is spoken */
  flyins?: LegendFlyin[];
  /** One-line caption pages that never wrap (stream review shorts) */
  singleLineCaptions?: boolean;
  /** First-frames title card (the feed thumbnail) */
  thumb?: CardThumb;
}

export interface CardThumb {
  text: string;
  /** staticFile()-relative square headshot still */
  headshotSrc?: string;
  /** staticFile()-relative card art */
  cardSrc?: string;
}

export interface LegendFlyin {
  /** staticFile()-relative transparent render, e.g. "shorts-src/legends/Zed.png" */
  src: string;
  name: string;
  /** ms-relative to the short; computed by build-short.ts from caption tokens */
  startMs: number;
  durationMs: number;
  /** 0 = left slot (tilts left), 1 = right slot (tilts right) */
  lane: number;
}

export const SAMPLE_SHORT_PROPS: CardShortProps = {
  clipSrc: "shorts-src/sample.mp4",
  cardSrc: "shorts-src/cards/sample.png",
  cardName: "Endless Riches",
  rating: 5,
  durationSec: 5,
  captions: [
    { text: "This", startMs: 200, endMs: 400, timestampMs: 300, confidence: 1 },
    { text: " card", startMs: 400, endMs: 650, timestampMs: 520, confidence: 1 },
    { text: " is", startMs: 650, endMs: 800, timestampMs: 720, confidence: 1 },
    { text: " busted", startMs: 800, endMs: 1300, timestampMs: 1050, confidence: 1 },
  ],
};
