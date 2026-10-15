// Prop types + studio sample for the generic caption-styled clip short (the
// long-form → shorts tool). Kept free of Remotion imports like props.ts.
import type { Caption } from "@remotion/captions";

export interface ClipShortProps {
  /**
   * Video source: an absolute URL (the job pipeline serves cut clips from
   * /api/jobs/[id]/media/…) or a staticFile()-relative path for studio work.
   */
  src: string;
  durationSec: number;
  /** Word tokens, ms-relative to the start of the clip */
  captions: Caption[];
  /** Hook line shown as a title card over the first ~2 seconds */
  hook?: string;
  /** Vertical center of the caption block (default 1330 — lower third) */
  captionY?: number;
}

export const SAMPLE_CLIP_PROPS: ClipShortProps = {
  src: "shorts-src/sample.mp4",
  durationSec: 5,
  hook: "This card is a problem",
  captions: [
    { text: "This", startMs: 200, endMs: 400, timestampMs: 300, confidence: 1 },
    { text: " card", startMs: 400, endMs: 650, timestampMs: 520, confidence: 1 },
    { text: " is", startMs: 650, endMs: 800, timestampMs: 720, confidence: 1 },
    { text: " a", startMs: 800, endMs: 900, timestampMs: 850, confidence: 1 },
    { text: " problem", startMs: 900, endMs: 1500, timestampMs: 1200, confidence: 1 },
  ],
};
