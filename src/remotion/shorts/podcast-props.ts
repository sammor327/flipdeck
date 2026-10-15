// Prop types + studio sample for The Winning Point podcast shorts. Kept free
// of Remotion imports (same rationale as props.ts).
import type { Caption } from "@remotion/captions";

/** One speaker feed's mezzanine clip + how to crop its 1920x1080 frame into
 * the 1080x1920 canvas. cropX/cropY are the source-pixel point that should
 * land at the canvas center; zoom 1 = source height fills canvas height. */
export interface PodcastFeed {
  name: string;
  /** staticFile()-relative video-only mezzanine, time-aligned to the short */
  src: string;
  cropX: number;
  cropY: number;
  zoom: number;
}

/** Active-speaker timeline segment, ms relative to the short. Contiguous.
 * Optional crop fields override the feed defaults for this one shot (people
 * lean around over 45 minutes; centering is per-shot, not per-feed). */
export interface SpeakerCut {
  feed: string;
  fromMs: number;
  toMs: number;
  cropX?: number;
  cropY?: number;
  zoom?: number;
}

export type InsertType = "takeover" | "sheet" | "split" | "graphic";

/** A card-art (or meme graphic) insert mimicking the reference shorts:
 * takeover = full-screen tilted card(s) on a brand plate (example 2),
 * sheet    = card slides up as a bottom sheet under the speaker (example 4),
 * split    = speaker bottom panel + card collage top (example 4),
 * graphic  = full-screen meme text/image on black (example 3). */
export interface CardInsert {
  type: InsertType;
  /** staticFile()-relative images (cards), fanned when more than one */
  cards: string[];
  /** big centered text for "graphic" inserts */
  text?: string;
  /** staticFile()-relative background for takeover/split (default brand plate) */
  bg?: string;
  startMs: number;
  durationMs: number;
}

/** First-frames title card — becomes the feed/grid thumbnail. Near-black
 * grain ground, WP logo, circle headshot and/or tilted card, escalating text. */
export interface ThumbCard {
  /** big text, escalates the title rather than repeating it */
  text: string;
  /** staticFile()-relative square headshot (circle-cropped at render) */
  headshotSrc?: string;
  /** staticFile()-relative card image, shown tilted behind/beside the face */
  cardSrc?: string;
}

export interface MusicBed {
  /** staticFile()-relative audio file, looped under the speech */
  src: string;
  /** 0..1 (default 0.12 — speech stays dominant) */
  volume?: number;
}

export interface SoundEffect {
  /** staticFile()-relative audio file */
  src: string;
  startMs: number;
  /** 0..1 (default 0.5) */
  volume?: number;
}

export interface PodcastShortProps {
  /** staticFile()-relative program-mix audio (m4a) for the whole short */
  audioSrc: string;
  feeds: PodcastFeed[];
  cuts: SpeakerCut[];
  captions: Caption[];
  inserts?: CardInsert[];
  durationSec: number;
  /** staticFile()-relative logo with alpha (default the WP logo) */
  logoSrc?: string;
  /** Vertical center of the caption block */
  captionY?: number;
  /** How long a caption page may span, ms (default 1500). Lower = shorter
   * pages that turn over faster, so words land closer to when they're
   * spoken; higher = fewer, denser pages. */
  captionWindowMs?: number;
  thumb?: ThumbCard;
  music?: MusicBed;
  sfx?: SoundEffect[];
}

export const SAMPLE_PODCAST_PROPS: PodcastShortProps = {
  audioSrc: "shorts-src/sample-mix.m4a",
  feeds: [
    { name: "host", src: "shorts-src/sample.mp4", cropX: 960, cropY: 460, zoom: 1.35 },
  ],
  cuts: [{ feed: "host", fromMs: 0, toMs: 5000 }],
  captions: [
    { text: "This", startMs: 200, endMs: 400, timestampMs: 300, confidence: 1 },
    { text: " take", startMs: 400, endMs: 650, timestampMs: 520, confidence: 1 },
    { text: " is", startMs: 650, endMs: 800, timestampMs: 720, confidence: 1 },
    { text: " spicy", startMs: 800, endMs: 1300, timestampMs: 1050, confidence: 1 },
  ],
  durationSec: 5,
};
