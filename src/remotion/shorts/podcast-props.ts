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
  /** punch-in: the shot opens at this zoom and eases to `zoom` over ~0.25 s */
  zoomFrom?: number;
  /** how long the zoomFrom -> zoom move takes, ms (default 250: a punch-in;
   * the whole shot for a slow push-in, C9 ARAM G2 Shorts round 2) */
  zoomEaseMs?: number;
}

export type InsertType = "takeover" | "sheet" | "split" | "graphic" | "panel" | "flip" | "stack" | "bubble" | "fly" | "drop" | "grade";

/** Data graphics drawn inside the short (WP72 round 2): a standings table, a
 * ban count over a card grid, a player plate, and an end card. Square plates,
 * no accent edges (Sam's no-AI-card rule), TES grain + arrows ground. */
export type PanelData =
  | {
      kind: "top8";
      kicker: string;
      title: string;
      rows: { rank: number; tag: string; legend: string; icon: string; hl?: boolean }[];
    }
  | { kind: "bans"; logo: string; count: string; label: string; cards: string[]; hl: number[] }
  | {
      kind: "player";
      photo: string;
      name: string;
      team?: string;
      lines: { big: string; event: string; sub: string; icon?: string }[];
    }
  | { kind: "end"; question: string; accent?: string; cards?: string[]; labels?: string[]; image?: string; lines?: string[] }
  /** a set logo over a few of its cards, each with an optional tag under it */
  | { kind: "set"; logo: string; cards: string[]; tags?: string[] }
  /** board states: a legend with the cards around it, one row each; a card
   * written "token:<Name>" is drawn as a plain token plate (no art exists) */
  | { kind: "boards"; rows: { label: string; legend: string; cards: string[]; atMs?: number }[] }
  /** a stat face-off: rarity icon, a big count and a label per column */
  | { kind: "stat"; kicker: string; title: string; cols: { icon: string; big: string; label: string; hl?: boolean }[]; foot?: string }
  /** a set logo over a wall of many small cards that cascade in (a set's 75 cards);
   * `landscape` draws them sideways (battlefields) */
  | { kind: "wall"; logo?: string; title: string; count?: string; cards: string[]; cols?: number; landscape?: boolean }
  /** one full-bleed image that judders and flickers (the 300-card tower), big text over it */
  | { kind: "hero"; image: string; text?: string; accent?: string }
  /** an augment-selection screen: tiered option cards that flip in, one picked */
  | {
      kind: "augment";
      header: string;
      /** the small line over the header (default "ARAM MAYHEM"; "" for none) */
      sub?: string;
      /** face = where the legend's face is on its card (0..1 of the card) and how much of the
       * card's width the circle shows, so the circle centres on the face (C9 ARAM G2 round 4) */
      options: { image: string; name: string; tier: "silver" | "gold" | "prismatic"; face?: { x: number; y: number; size: number } }[];
      pickAtMs?: number;
      pick?: number;
      /** "tes": the TES grain + arrows ground in place of the League blue */
      ground?: "tes";
    }
  /** players in rows: portrait, name tag and their legends (cards), each row landing at atMs */
  /** faceDown: every row is up from the start with its cards face down, and each row's cards
   * turn over at its atMs, player by player (C9 ARAM G2 round 4) */
  | { kind: "roster"; title: string; accent?: string; faceDown?: boolean; rows: { name: string; portrait: string; cards: string[]; atMs?: number }[] }
  /** viewer comments that slam onto the screen one by one under a title */
  | { kind: "comments"; title: string; accent?: string; comments: { handle: string; text: string }[]; gapMs?: number };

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
  /** takeover: a small square tag under the card ("BANNED NOV 23") */
  label?: string;
  /** takeover: one tag per card, under each card ("" for none) */
  tags?: string[];
  /** takeover: turn the cards' hue by this many degrees (orange -> green is about 75) */
  hueShift?: number;
  /** takeover: ms from the insert start at which the hue turn starts */
  hueAtMs?: number;
  /** split: crop the speaker panel differently from the full-screen shot */
  speakerCrop?: { cropX?: number; cropY?: number; zoom?: number };
  /** stack: ms from the insert start at which each card lands on the pile */
  cardTimesMs?: number[];
  /** stack: per card, true for a landscape battlefield stored portrait */
  landscape?: boolean[];
  /** flip / stack: "split" keeps the speaker in a bottom panel (default full) */
  layout?: "full" | "split";
  /** flip: ms from the insert start at which the face-down card turns over */
  flipAtMs?: number;
  panel?: PanelData;
  /** bubble: cut-out head (transparent PNG) whose top half flaps as it talks */
  head?: string;
  /** bubble: 0..1 mouth openness every 40 ms from the insert start (a mic envelope) */
  mouth?: number[];
  /** fly: one image that flies up from the bottom and holds (an event graphic) */
  image?: string;
  /** drop: where the image lands (canvas px, its bottom centre) and how wide it is;
   * it falls from above the frame, squashes on impact and shakes the picture */
  dropX?: number;
  dropY?: number;
  dropW?: number;
  /** hide the captions while this insert is up (its own text is the joke: a parody card) */
  hideCaptions?: boolean;
  /** sheet: card width (default 920); smaller keeps the face above it in view */
  sheetW?: number;
  /** grade: how far the red tint goes by the insert's end, 0..1 (default 1). A grade sits
   * over the picture, under the captions, and ramps up over its whole length */
  strength?: number;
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
  /**
   * "tes" = the card-review (Pre-Rift) look Sam picked on WP69: grain plate
   * with TES arrows, BlueGreen kicker, white text with one green word. A card
   * short gets the hook on top and the glowing card below (mock B); a short
   * with no card gets the face as the glowing hero (mock C). Default "wp": the
   * older gold layout.
   */
  style?: "wp" | "tes";
  /** "tes": the gradient line at the top (default "THE WINNING POINT") */
  kicker?: string;
  /** "tes", no-card layout: the white line under the kicker */
  topic?: string;
  /** "tes": the word of `text` drawn in green */
  accent?: string;
  /** "tes": two set logos with VS between them, in place of the face */
  logos?: string[];
  /** "tes": a face-down card (plain back) with this chit image on top, in place of the face */
  chitOnBack?: string;
  /** "tes": two faces side by side (a duo), in place of the single face */
  faces?: string[];
  /** "tes": a 16:9 graphic as the hero, in place of the face */
  heroImage?: string;
  /** "tes": the long-form video's thumbnail, framed near the top, with `faces` or `cards` over its lower edge */
  longform?: string;
  /** "tes": cut-out cards (transparent PNGs) in a row, no frame */
  cards?: string[];
  /** "tes": a cut-out graphic (transparent PNG) with no frame, e.g. a board */
  heroBare?: string;
  /** "tes": leave out the TES arrows behind (they show on every layout otherwise, long-form included) */
  noArrows?: boolean;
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
  /** includes any tail (an end card held after the last word) */
  durationSec: number;
  /** seconds of speech; the rest of durationSec is tail with no feed or captions */
  speechSec?: number;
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
  /** caption pages inside these windows render bigger (a line to play up) */
  captionBoost?: { fromMs: number; toMs: number; scale: number }[];
  /** render frame rate (default 60). 50 for cameras that hold 50 real frames a
   * second (C9 ARAM ATEM ISOs): 25 fps mezzanines then show each frame twice. */
  fps?: number;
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
