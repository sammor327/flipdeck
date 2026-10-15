// The SHAPE of a Judge's Corner carousel piece, plus the pure helpers that read
// it. Same split, and for the same reason, as first40-shape.ts: the builder
// reaches the card catalog, the catalog reaches the filesystem, and importing
// any VALUE from it into a Remotion component drags `fs` into the webpack
// bundle and kills the render. Compositions import only from here.
//
// Judge's Corner is the rules-update franchise: an L3 judge walks through every
// FAQ, ban list and rules patch Riot puts out, usually within 48 hours. The
// carousel is the Instagram cut of one episode. It borrows the First 40 slide
// grammar wholesale (cover, at-a-glance board, payoff at slide 3, art-only
// collapse, outro) because that order was earned from per-slide engagement and
// nothing about this format argues against it.

import type { GuideCard } from "./shape";

export interface JudgeCard extends GuideCard {
  /**
   * True when the vendored scan is already wider than tall. Battlefields come
   * portrait from the Registry (turned 90°) but landscape from the TCGplayer
   * CDN, so the renderer has to be told which ones still need rotating.
   */
  landscape?: boolean;
}

/** One ruling: the question people asked, the answer, and why it matters. */
export interface JudgeRuling {
  /** Short slug, for the slide file name. */
  id: string;
  /** The question in the reader's words, not the FAQ's. */
  question: string;
  /** The answer in one line. This is the thing being screenshotted. */
  verdict: string;
  /** Why it is true and what it changes. */
  body: string;
  /**
   * Set when `body` is Riot's own words rather than a condensation of them.
   * The slide then renders the body as a quote and prints this as the
   * attribution.
   *
   * Worth having as its own field rather than a house rule about quote marks:
   * on the layering rulings the difference between the document's phrasing and
   * a paraphrase is the difference between right and wrong. The first draft of
   * the Aphelios slide said "attaching is a replacement effect", which inverts
   * what the FAQ actually says. Svellsongur's ABILITY is the replacement
   * effect; it replaces the attach event with that event plus the copy.
   */
  source?: string;
  /** Every card named in the copy above. The rule is: no name without art. */
  cards: JudgeCard[];
}

/** A short entry on the round-up slide: one card, one line. */
export interface JudgeNote {
  card: JudgeCard;
  verdict: string;
  body: string;
}

/**
 * The cover's hero image, in one of three flavours. The kind decides what the
 * renderer has to DO to the file, which is why it is declared rather than
 * guessed from the path.
 *
 * `legend` is a transparent full-body cut-out from `public/legends`, placed the
 * First 40 way: measured with the skill's cover_crop.py, head filling roughly
 * the top third, body bleeding off every edge. Drawn untouched.
 *
 * `cutout` is a transparent cut-out of a real person from `public/judge`, for
 * example a studio photo of the guest with the background already keyed. Also
 * drawn untouched: it is the same job as a legend, just a different subject.
 *
 * `portrait` is a RECTANGULAR still, typically cropped out of the episode's own
 * footage. It gets a left-edge feather doing the job a cut-out's alpha does,
 * and a near-greyscale grade so BlueGreen stays the only colour on the slide.
 */
export interface JudgeHero {
  kind: "legend" | "cutout" | "portrait";
  file: string;
  height: string;
  left: string;
  top: string;
  /** Mirror a cut-out that faces the wrong way. See the F40 design notes. */
  flip?: boolean;
}

export interface JudgePiece {
  slug: string;
  /** "Judge's Corner". Locked string, never drifts (see the packaging notes). */
  series: string;
  /** "The Vendetta Rules FAQ". */
  title: string;
  /** The set or update this episode covers, for the outro strap. */
  scope: string;
  hook: string;
  guest: { name: string; credential: string };
  cover: JudgeHero;
  board: {
    headline: string;
    stats: { label: string; value: string }[];
    /** 4-to-6-word fragments, not sentences. Same rule as the F40 identity. */
    short: string[];
    /**
     * Who did the work. Real people are named here, so these strings are
     * confirmed against the episode rather than paraphrased.
     */
    credits: { label: string; names: string }[];
  };
  rulings: JudgeRuling[];
  roundup: { eyebrow: string; title: string; notes: JudgeNote[] };
  outro: { line: string; ask: string };
}

/** Card art aspect (716×1000 scans), shared with the First 40 pipeline. */
export const CARD_ASPECT = 716 / 1000;

export type JudgeSlideId = "cover" | "board" | `ruling-${number}` | "roundup" | "outro";

/**
 * The ordered slide list. Seven slides, mirroring the posted First 40 order:
 * cover, at-a-glance board, then the payoff at slide 3, because the visual
 * payoff at position 3 was the only interior slide that lifted engagement on
 * the first post of that series. The rulings are authored most-newsworthy
 * first, so ruling 0 lands there.
 */
export function slidesFor(piece: JudgePiece): JudgeSlideId[] {
  return [
    "cover",
    "board",
    ...piece.rulings.map((_, i) => `ruling-${i}` as const),
    ...(piece.roundup.notes.length ? (["roundup"] as const) : []),
    "outro",
  ];
}

export function rulingForSlide(piece: JudgePiece, slide: JudgeSlideId): JudgeRuling | null {
  const m = slide.match(/^ruling-(\d+)$/);
  return m ? piece.rulings[Number(m[1])] ?? null : null;
}

// ── Fitting the ruling slides ───────────────────────────────────────────────
// A ruling slide stacks head, card art, verdict and body, and how much copy a
// ruling carries varies a lot: the Svellsongur reversal needs three sentences
// of layer order, "you can steal it" needs one. Rather than hand-tune each
// slide, the slides measure themselves and shrink the art first, then the body
// type. (The First 40 equivalent is fitGroups; kept separate because the block
// stack is different and sharing it would mean a parameter per difference.)
//
// The fit is solved ONCE for the whole episode rather than per slide, which is
// the one place this deliberately diverges from First 40. A carousel is swiped,
// so cards that jump size between consecutive slides read as a mistake; the
// First 40 group slides get away with it because their card counts differ
// visibly anyway. Here every ruling shows two cards, so they must match.

/** Mean glyph advance as a fraction of font size, measured off real renders. */
const CHAR_WIDTH = 0.575;
const BODY_LINE = 1.36;
const VERDICT_SIZE = 44;
/** The gaps space-evenly puts around the art row and the copy block. */
const CHROME = 165;

export function estimateLines(text: string, fontSize: number, width: number): number {
  const perLine = Math.max(1, Math.floor(width / (fontSize * CHAR_WIDTH)));
  return Math.max(1, Math.ceil(text.length / perLine));
}

export interface RulingFit {
  artHeight: number;
  bodySize: number;
}

/** The attribution line under a quoted body, plus its gap. */
const SOURCE_HEIGHT = 38;
/** The quote rule plus its padding, which narrows the body column. */
export const QUOTE_INDENT = 28;

/** Stacked height of one ruling's copy at a given body size. */
function copyHeight(
  ruling: { verdict: string; body: string; source?: string },
  bodySize: number,
  width: number
): number {
  // A quoted body is indented behind its rule, so it measures against a
  // narrower column than the verdict does.
  const bodyWidth = ruling.source ? width - QUOTE_INDENT : width;
  return (
    estimateLines(ruling.verdict, VERDICT_SIZE, width) * VERDICT_SIZE * 1.16 +
    estimateLines(ruling.body, bodySize, bodyWidth) * bodySize * BODY_LINE +
    (ruling.source ? SOURCE_HEIGHT : 0) +
    CHROME
  );
}

/** The largest art and type that fit EVERY ruling in the episode. */
export function fitRulings(
  rulings: { verdict: string; body: string; source?: string }[],
  opts: { width: number; available: number; maxArt: number; maxBody: number }
): RulingFit {
  const { width, available, maxArt, maxBody } = opts;
  for (let bodySize = maxBody; bodySize >= 22; bodySize -= 1) {
    const worst = Math.max(...rulings.map((r) => copyHeight(r, bodySize, width)));
    for (let artHeight = maxArt; artHeight >= Math.round(maxArt * 0.62); artHeight -= 5) {
      if (worst + artHeight <= available) return { artHeight, bodySize };
    }
  }
  return { artHeight: Math.round(maxArt * 0.62), bodySize: 22 };
}
