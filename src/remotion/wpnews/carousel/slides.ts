// The 10-slide Instagram carousel condensed out of the news plate set.
//
// Copy lives here, but every FACT comes from ../props.ts. That is deliberate:
// the landscape plates and the carousel say the same things about the same
// announcements, so a correction to a date or a card count is made once and
// both surfaces move. Nothing here restates a number that props.ts already
// holds; it reaches for it.
//
// House rules inherited from the First 40 carousels:
//   - No em dashes anywhere that renders (carousel.test.ts enforces it).
//   - Fragments, not sentences, wherever the slide is a board rather than prose.
//   - Nothing named on screen without something to look at on the same slide.
import type { ArtId } from "../art";
import { WPNEWS } from "../props";

/** Instagram's portrait carousel frame. */
export const IG_W = 1080;
export const IG_H = 1350;

export type SlideId =
  | "cover"
  | "packs"
  | "draft"
  | "lineup"
  | "radiance"
  | "legacy"
  | "reckoning"
  | "products"
  | "play"
  | "outro";

export interface SlideSpec {
  id: SlideId;
  /** Output filename gets this, zero-padded by position. */
  label: string;
}

/**
 * Running order. The cover carries the hook, then the two biggest rules-level
 * stories lead, because the pack change and draft are what a Riftbound player
 * actually has to act on. Product and date slides sit behind them.
 */
export const SLIDES: SlideSpec[] = [
  { id: "cover", label: "cover" },
  { id: "packs", label: "packs" },
  { id: "draft", label: "draft" },
  { id: "lineup", label: "lineup" },
  { id: "radiance", label: "radiance" },
  { id: "legacy", label: "legacy" },
  { id: "reckoning", label: "reckoning" },
  { id: "products", label: "products" },
  { id: "play", label: "play" },
  { id: "outro", label: "outro" },
];

export function slideIndex(id: SlideId): number {
  const i = SLIDES.findIndex((s) => s.id === id);
  if (i < 0) throw new Error(`unknown carousel slide: ${id}`);
  return i;
}

/** `01-cover`, `02-packs`, … matching the First 40 output convention. */
export function slideFilename(spec: SlideSpec): string {
  return `${String(slideIndex(spec.id) + 1).padStart(2, "0")}-${spec.label}`;
}

// ── Title fitting ───────────────────────────────────────────────────────────

/** Text column width: the 1080 frame less the 88px padding on each side. */
export const COLUMN = 904;

/** Type sizes the three title kinds render at. Keep in sync with Carousel.tsx. */
export const TITLE_SIZE = { cover: 100, content: 74, set: 92 } as const;

/**
 * Rough rendered width of a title, in pixels.
 *
 * Every title on this carousel has to sit on ONE line: a title that wraps
 * pushes the whole slide down and, per review, reads as filler. There is no
 * text-measuring API available where this runs, so this estimates from an
 * average glyph advance for Akzidenz-Grotesk Next ExtraBold (~0.52em, measured
 * off the rendered slides). It is an approximation, so `carousel.test.ts` keeps
 * a safety margin and the render still gets looked at.
 */
export function titleWidth(title: string, size: number): number {
  return title.length * size * 0.52;
}

export function fitsOneLine(title: string, size: number): boolean {
  return titleWidth(title, size) <= COLUMN;
}

/** The standfirst renders at this size. Keep in sync with Carousel.tsx. */
export const KICKER_SIZE = 33;

// ── Art fitting ─────────────────────────────────────────────────────────────
//
// A fixed art height left every slide with a different amount of dead space at
// the bottom, because the body block above it is a different height on each
// one: five bullets on the play slide, four short ones on the lineup slide.
// Same class of problem `fitGroups()` solves for the First 40 carousels, so the
// same answer: measure the fixed furniture, give the rest to the image.

/** Vertical budget between the top padding and the footer band. */
const CANVAS = IG_H - 88 - 150;

/** Heights the slide's fixed furniture occupies, measured off the renders. */
const FURNITURE = {
  head: 175,
  gapHead: 44,
  gapArt: 52,
  gapKicker: 30,
  kicker: 72,
  bulletLine: 46,
  bulletGap: 22,
  /**
   * Set slides: the stat row plus its 38/34 margins. Measured at 194, not the
   * 170 first guessed: that 24px shortfall was enough to push Legacy's
   * standfirst into the corner wordmark, since Legacy is the one set with
   * enough legends to need a second chip row.
   */
  stats: 194,
  /** Set slides: one row of legend chips. */
  chipRow: 62,
  chipBlock: 34,
} as const;

/**
 * Held back from the art on every slide.
 *
 * Every number above is an estimate of what the browser will actually lay out,
 * so they can run a few pixels optimistic. Giving the art slightly less than
 * the arithmetic allows means an optimistic estimate costs a little whitespace
 * rather than a collision with the footer.
 */
const SAFETY = 24;

/** How many lines a bullet wraps to in the text column. */
export function bulletLines(text: string, size = 34): number {
  return Math.max(1, Math.ceil((text.length * size * 0.5) / COLUMN));
}

function bodyHeight(bullets: string[]): number {
  const lines = bullets.reduce((n, b) => n + bulletLines(b), 0);
  return lines * FURNITURE.bulletLine + (bullets.length - 1) * FURNITURE.bulletGap;
}

/** Art never shrinks below this (illegible) or grows past it (crowds the copy). */
export const ART_HEIGHT = { min: 250, max: 480 } as const;

function clampArt(h: number): number {
  return Math.round(Math.min(ART_HEIGHT.max, Math.max(ART_HEIGHT.min, h)));
}

/** Art height for a bulleted content slide. */
export function contentArtHeight(bullets: string[], hasKicker = true): number {
  const fixed =
    FURNITURE.head +
    FURNITURE.gapHead +
    bodyHeight(bullets) +
    FURNITURE.gapArt +
    (hasKicker ? FURNITURE.gapKicker + FURNITURE.kicker : 0);
  return clampArt(CANVAS - fixed - SAFETY);
}

/** Art height for a set slide, whose body is the stat row plus legend chips. */
export function setArtHeight(legends: number): number {
  const rows = Math.ceil(legends / 6);
  const fixed =
    FURNITURE.head +
    FURNITURE.stats +
    rows * FURNITURE.chipRow +
    FURNITURE.chipBlock +
    18 +
    FURNITURE.gapKicker +
    FURNITURE.kicker;
  return clampArt(CANVAS - fixed - SAFETY);
}

// ── Copy ────────────────────────────────────────────────────────────────────

export const COVER = {
  eyebrow: "AUGUST 2026",
  title: "Riot's big week",
  hook: "Six articles, four sets, and one pack change that actually matters.",
};

export const OUTRO = {
  title: "You're caught up",
  lines: [
    "Six articles, four sets, one pack change.",
    "Full breakdown on The Winning Point.",
  ],
  cta: "Follow for Riftbound news that skips the filler.",
};

export interface Bullet {
  text: string;
}

export interface ContentSlide {
  eyebrow: string;
  title: string;
  /** Short board copy. Fragments where the slide is a list. */
  bullets: string[];
  art?: ArtId;
  /** The one line the slide is really about. */
  kicker?: string;
}

/**
 * Slide 2. The pack change is the lead because it is the only announcement that
 * changes what is physically in a product you buy.
 */
export const PACKS: ContentSlide = {
  eyebrow: "PRODUCTS AND SETS",
  title: "A new Legend slot",
  bullets: [
    `Commons drop from ${WPNEWS.packBefore[0].value} to ${WPNEWS.packAfter[0].value} per pack.`,
    "That slot becomes a Legend or a Battlefield, roughly 50/50.",
    "Showcase Legends still come from the Overnumber slot.",
    "Starts with Legacy, so Radiance packs are unchanged.",
  ],
  art: "legacy-products",
  kicker: "Riot's fix for Legends eating the wrong slot.",
};

export const DRAFT: ContentSlide = {
  eyebrow: "SET 6: LEGACY",
  title: "Built for draft",
  bullets: [
    "Champion synergies designed so picks compound.",
    "Signpost cards at lower rarities.",
    `${WPNEWS.set6.cards} cards, the biggest pool yet.`,
    "The new Legend slot feeds limited too.",
  ],
  art: "legacy-regions",
  kicker: "The first set Riot is hanging its hat on for draft.",
};

export const LINEUP: ContentSlide = {
  eyebrow: "MAPPED THROUGH 2027",
  title: "Four sets, all dated",
  bullets: WPNEWS.lineup2027.map((s) => `${s.name}: ${s.date}`),
  art: "sets-2027-lineup",
  kicker: "Set 8 is Bandle City. Set 9 is just teaser art.",
};

export const PRODUCTS: ContentSlide = {
  eyebrow: "FOUR PRODUCTS",
  title: "What to save for",
  bullets: [
    `Secret Garden: ${WPNEWS.secretGarden.price}, event exclusive, four events.`,
    "T1 Worlds Collection: drawing Aug 14 to 17, ships October.",
    `Gift of the Rift: ${WPNEWS.giftOfTheRift.release}, 16 boosters.`,
    "Proving Grounds 2nd Edition: Feb 19, 2027, $40.",
  ],
  art: "secret-garden-hero",
  kicker: "Only the T1 bundle has serialized cards.",
};

export const PLAY: ContentSlide = {
  eyebrow: "ORGANIZED PLAY",
  title: "$50,000 in Stuttgart",
  bullets: [
    // Title already carries the money and the city, so the bullet adds the venue.
    "European Regional: Nov 6 to 8, Hall H, Messe Stuttgart.",
    "Top 8 earn a Worlds invite.",
    "2027: Summoner Skirmish retires after Radiance.",
    "Nexus Cup and Challenge Series replace it.",
    "Events move to PlayRiftbound.com on Sept 14.",
  ],
  art: "sop-premier-ladder",
  kicker: "Regional Championships become Continentals.",
};

/** Set plates. These reuse the full SetSpec so the numbers cannot drift. */
export const SET_SLIDES = [
  { key: "radiance" as const, spec: WPNEWS.set5, eyebrow: "SET 5", art: "radiance-products" as ArtId },
  { key: "legacy" as const, spec: WPNEWS.set6, eyebrow: "SET 6", art: "league-classic-art" as ArtId },
  // Key art rather than the booster shot: it is the only Reckoning image with
  // enough contrast to carry a slide on its own.
  { key: "reckoning" as const, spec: WPNEWS.set7, eyebrow: "SET 7", art: "reckoning-hero" as ArtId },
];
