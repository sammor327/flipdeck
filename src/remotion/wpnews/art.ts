// The article imagery, as the renderer sees it.
//
// Slugs match scripts/wpnews/fetch-art.ts, which vendors the files into
// public/riftbound-news/. `caption` is what the plate prints under the frame:
// short, and describing what the image IS rather than restating the headline,
// because an uncaptioned product shot on a news plate is an unsourced claim.
//
// Run `npm run wpn:art` before the first render on a fresh checkout: the files
// are vendored, not committed as build output, and a missing file renders as an
// empty frame rather than failing the render.

export interface Art {
  /** File basename in public/riftbound-news/, extension included. */
  file: string;
  /**
   * Width over height of the vendored (already cropped) file.
   *
   * Frames size themselves from this rather than letterboxing the image inside
   * a fixed box, so a portrait card reveal and a landscape product shot each
   * get a frame that hugs the art. Without it, the 0.74-aspect card reveals sat
   * in wide boxes with dead bars either side. Regenerate alongside any re-crop.
   */
  aspect: number;
  caption: string;
}

export const ART = {
  "sets-2027-lineup": { file: "sets-2027-lineup.jpg", aspect: 1.777, caption: "Riot's own 2027 timeline" },
  // Sits under "a few more things up our sleeve for 2026" in the article, but
  // the image itself is Radiance key art. Caption says what it shows.
  "more-to-come-2026": { file: "more-to-come-2026.jpg", aspect: 1.779, caption: "Radiance key art" },

  "secret-garden-hero": { file: "secret-garden-hero.jpg", aspect: 1.32, caption: "The box" },
  "secret-garden-cards": { file: "secret-garden-cards.jpg", aspect: 1.779, caption: "Ivern, Lillia, Ultrasoft Poro" },

  "t1-collection": { file: "t1-collection.jpg", aspect: 1.995, caption: "The full collection" },
  "t1-player-bundle": { file: "t1-player-bundle.jpg", aspect: 1.088, caption: "The Player Bundle" },

  "gift-of-the-rift": { file: "gift-of-the-rift.jpg", aspect: 1.777, caption: "The bundle" },
  "gift-akali-promo": { file: "gift-akali-promo.jpg", aspect: 0.742, caption: "Akali promo, English only" },

  "radiance-products": { file: "radiance-products.jpg", aspect: 1.272, caption: "Radiance products" },
  "radiance-card-tease": { file: "radiance-card-tease.jpg", aspect: 0.74, caption: "A Radiance card, revealed early" },

  "legacy-regions": { file: "legacy-regions.jpg", aspect: 1.814, caption: "Legacy key art" },
  "legacy-products": { file: "legacy-products.jpg", aspect: 1.845, caption: "Legacy booster display" },
  "league-classic-art": { file: "league-classic-art.jpg", aspect: 1.777, caption: "League Classic inspired art" },

  "templating-unit": { file: "templating-unit.jpg", aspect: 0.74, caption: "A Legacy unit, new templating" },
  "grey-backing": { file: "grey-backing.jpg", aspect: 0.74, caption: "The grey backing" },
  "the-arrow": { file: "the-arrow.jpg", aspect: 0.732, caption: "The arrow" },
  "minion-card": { file: "minion-card.jpg", aspect: 0.74, caption: "The Minion, for store Rune Kits" },

  "proving-grounds-2": { file: "proving-grounds-2.jpg", aspect: 2.069, caption: "Proving Grounds, 2nd Edition" },

  "reckoning-hero": { file: "reckoning-hero.jpg", aspect: 1.777, caption: "The Reckoning key art" },
  // Slug is historical: the article paragraph above it talks about champions,
  // but the image itself is a sealed booster. Caption says what it shows.
  "reckoning-champions": { file: "reckoning-champions.jpg", aspect: 1.777, caption: "A Reckoning booster" },
  "reckoning-card": { file: "reckoning-card.jpg", aspect: 0.742, caption: "A Reckoning card" },

  "set8-concept-a": { file: "set8-concept-a.jpg", aspect: 1.777, caption: "Set 8 concept" },
  "set8-concept-b": { file: "set8-concept-b.jpg", aspect: 1.777, caption: "Set 8 concept" },
  "set9-teaser-a": { file: "set9-teaser-a.jpg", aspect: 1.777, caption: "Set 9 teaser" },
  "set9-teaser-b": { file: "set9-teaser-b.jpg", aspect: 1.777, caption: "Set 9 teaser" },

  "rc-participation": { file: "rc-participation.png", aspect: 0.736, caption: "Every competitor" },
  "rc-day2": { file: "rc-day2.png", aspect: 0.736, caption: "Day 2" },
  "rc-top8": { file: "rc-top8.png", aspect: 2.443, caption: "Top 8" },
  "rc-champion": { file: "rc-champion.png", aspect: 2.294, caption: "Champion" },
  "rc-first-look": { file: "rc-first-look.jpg", aspect: 0.729, caption: "The Regional Championship promos" },

  "sop-future": { file: "sop-future.jpg", aspect: 1.777, caption: "Organized play in 2027" },
  "sop-premier-ladder": { file: "sop-premier-ladder.jpg", aspect: 1.777, caption: "Riot's Premier Play ladder" },
  "sop-local": { file: "sop-local.jpg", aspect: 1.777, caption: "Local organized play" },
} as const satisfies Record<string, Art>;

export type ArtId = keyof typeof ART;

export function art(id: ArtId): Art {
  return ART[id];
}
