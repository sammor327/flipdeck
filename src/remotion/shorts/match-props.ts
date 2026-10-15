// Prop types + studio sample for the tournament-match short (CN vs The World
// playoffs). Kept free of Remotion imports, same rationale as props.ts.
import type { Caption } from "@remotion/captions";

export interface MatchShortProps {
  /** staticFile()-relative mezzanine, already cropped to the board and 1080 wide */
  clipSrc: string;
  durationSec: number;
  /** Word tokens, ms-relative to the start of the short */
  captions: Caption[];

  /** Bracket round, e.g. "GRAND FINALS" / "TOP 4" */
  round: string;
  /** Hook shown on the title card; never repeats the video title */
  hook: string;
  /** Left/right competitors for the header chips */
  left: MatchPlayer;
  right: MatchPlayer;

  /** Title-card length. 3 frames = a thumbnail beat, not a real card. */
  titleFrames?: number;
  /** Vertical centre of the caption block */
  captionY?: number;
}

export interface MatchPlayer {
  /** Broadcast plate spelling, e.g. "AIPOTU" */
  name: string;
  /** Champion legend, e.g. "Diana" */
  champ: string;
  /** staticFile()-relative legend card crop for the chip */
  art?: string;
}

export const SAMPLE_MATCH_PROPS: MatchShortProps = {
  clipSrc: "shorts-src/sample.mp4",
  durationSec: 5,
  round: "GRAND FINALS",
  hook: "FROM 4 TO 8 IN ONE TURN",
  left: { name: "AIPOTU", champ: "Diana" },
  right: { name: "ROWAN WHITETHORN", champ: "Lux" },
  captions: [
    { text: "Ride", startMs: 200, endMs: 500, timestampMs: 350, confidence: 1 },
    { text: " the", startMs: 500, endMs: 640, timestampMs: 570, confidence: 1 },
    { text: " wind", startMs: 640, endMs: 1100, timestampMs: 870, confidence: 1 },
  ],
};
