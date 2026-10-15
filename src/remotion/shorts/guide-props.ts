// Prop types + studio sample for the deck-guide short (First 40 landscape
// deck techs). Kept free of Remotion imports, same rationale as props.ts.
import type { Caption } from "@remotion/captions";

export interface GuideCardFlyin {
  /** staticFile()-relative card render (full card, not a transparent cut-out) */
  src: string;
  name: string;
  /** ms-relative to the start of the short */
  startMs: number;
  durationMs: number;
  /** which half of the frame the card springs into */
  side: "left" | "right";
}

export interface GuideShortProps {
  /** staticFile()-relative mezzanine, native 16:9 scaled to 1080x608 */
  clipSrc: string;
  durationSec: number;
  /** Word tokens, ms-relative to the start of the short */
  captions: Caption[];

  /** Series label, e.g. "FIRST 40" — gradient line above the topic */
  series: string;
  /** Topic line, e.g. "AKALI · VENDETTA" */
  topic: string;
  /** Hook shown on the title card; never repeats the video title */
  hook: string;
  /** Optional tilted card render on the title card */
  thumbCardSrc?: string;

  /** Card renders that spring in over the clip when named */
  flyins?: GuideCardFlyin[];

  /** Title-card length. 3 frames = a thumbnail beat, not a real card. */
  titleFrames?: number;
  /** Vertical centre of the caption block */
  captionY?: number;
}

export const SAMPLE_GUIDE_PROPS: GuideShortProps = {
  clipSrc: "shorts-src/sample.mp4",
  durationSec: 5,
  series: "FIRST 40",
  topic: "AKALI · VENDETTA",
  hook: "SWINGING FOR 8 EVERY TURN",
  captions: [
    { text: "Swinging", startMs: 200, endMs: 500, timestampMs: 350, confidence: 1 },
    { text: " for", startMs: 500, endMs: 640, timestampMs: 570, confidence: 1 },
    { text: " eight", startMs: 640, endMs: 1100, timestampMs: 870, confidence: 1 },
  ],
};
