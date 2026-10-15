// Where each vendored article image came from.
//
// Kept separate from art.ts (which the renderer imports) because this file is
// only read by scripts/wpnews/fetch-art.ts. It is the provenance record: every
// image on a plate traces back to a specific article and a specific paragraph,
// so a claim made by a visual is as checkable as a claim made by the copy.
//
// `note` is the surrounding article text, trimmed. It is what the image is
// actually of, since Riot ships these with empty alt attributes.

export interface ArtSource {
  slug: string;
  src: string;
  article: "products" | "regionals" | "stateofplay";
  note: string;
  /**
   * Uniform mat to crop off, as [left, top, right, bottom] percentages of the
   * original. Riot letterboxes most card reveals onto a big white field, which
   * reads as a glaring white slab on a dark overlay plate, so we crop to the
   * content instead of shrinking the whole letterbox into the frame.
   *
   * Measured off the downloaded files (percentages are scale invariant, so they
   * apply to the original just as well) and then pulled in by half a percent on
   * every edge, so a measurement that is a pixel optimistic still cannot clip
   * the artwork. Applied by the CDN via `rect`, so the vendored file arrives
   * already trimmed and the renderer never has to know.
   */
  trim?: [number, number, number, number];
}

const CDN = "https://cmsassets.rgpub.io/sanity/images/dsfx7636/news_live";

export const ART_SOURCES: ArtSource[] = [
  // ── Products and Sets into 2027 ───────────────────────────────────────────
  {
    slug: "sets-2027-lineup",
    src: `${CDN}/7896f0a362830c461e7d82a79c644494f694b811-1478x832.jpg`,
    article: "products",
    note: "The sets we're cooking up for players in 2027",
  },
  {
    slug: "secret-garden-hero",
    src: `${CDN}/88d4655295fc06ecdd110241329cad33c2ff8610-1050x795.jpg`,
    article: "products",
    note: "Secret Garden product shot",
  },
  {
    slug: "secret-garden-cards",
    src: `${CDN}/cc21f40cf7969ff4a82f8e37fc34f0fac8830489-1039x584.jpg`,
    article: "products",
    note: "Secret Garden alt-art cards",
  },
  {
    slug: "t1-collection",
    src: `${CDN}/817926efcf17a4a71a8ed5505431b57eb47f68c6-1920x1080.jpg`,
    article: "products",
    note: "Riftbound x T1 2025 Worlds Champion Collection",
    trim: [0, 10.9, 0, 0],
  },
  {
    slug: "t1-player-bundle",
    src: `${CDN}/74f003439be52d41236c41b5cc06550cb6257bc5-1327x1220.jpg`,
    article: "products",
    note: "T1 Worlds Champion Player Bundle",
  },
  {
    slug: "gift-of-the-rift",
    src: `${CDN}/c29867848499a536072d5a4cc34082b9e28dc500-2880x1620.jpg`,
    article: "products",
    note: "Gift of the Rift Bundle",
  },
  {
    slug: "gift-akali-promo",
    src: `${CDN}/fdf97284fecd92386fac4a3a5fc7c881a931d302-1039x489.jpg`,
    article: "products",
    note: "Akali promo, exclusive to the English bundle",
    trim: [32.6, 0, 32.5, 0],
  },
  {
    slug: "more-to-come-2026",
    src: `${CDN}/8624f91c5b08f2e8dc2eb9a7dadb7ee86641fbd6-2312x1300.jpg`,
    article: "products",
    note: "A few more things up our sleeve for 2026",
  },
  {
    slug: "radiance-products",
    src: `${CDN}/61c59da3bca831fc19a8c4e0c52e5623a15e7f9b-1848x869.jpg`,
    article: "products",
    note: "Products coming in Radiance",
    trim: [22.4, 4.0, 22.5, 3.9],
  },
  {
    slug: "radiance-card-tease",
    src: `${CDN}/d9091cdd54e32007528034cfa6b2118d1a2f5283-1039x489.jpg`,
    article: "products",
    note: "A card from Radiance, shared in place of the Ultimate Rare",
    trim: [32.6, 0, 32.6, 0],
  },
  {
    slug: "legacy-regions",
    src: `${CDN}/3075b1c91e58ecbe6ab8feeda1e0069e7dababfa-1478x832.jpg`,
    article: "products",
    note: "Legacy and its regions",
    trim: [0, 0, 0, 2.0],
  },
  {
    slug: "legacy-products",
    src: `${CDN}/9d34ddcd273f4e2119ccad6c3b021f6166664a91-2880x1620.jpg`,
    article: "products",
    note: "Products coming in Legacy",
    trim: [0, 3.6, 0, 0],
  },
  {
    slug: "minion-card",
    src: `${CDN}/7131350f67c8197ded14aab941c7c8de770693f4-1039x489.jpg`,
    article: "products",
    note: "The Minion, new to store Rune Kits",
    trim: [32.6, 0, 32.6, 0],
  },
  {
    slug: "templating-unit",
    src: `${CDN}/4fbf5ca6f772a5c3086b0f9dd8f266a066048e2e-1039x489.jpg`,
    article: "products",
    note: "A Legacy unit showing the new templating",
    trim: [32.6, 0, 32.6, 0],
  },
  {
    slug: "grey-backing",
    src: `${CDN}/d07b21e10d2498e97340d8d8f05bf05beeca8928-1039x489.jpg`,
    article: "products",
    note: "The new grey backing for target backers",
    trim: [32.6, 0, 32.6, 0],
  },
  {
    slug: "the-arrow",
    src: `${CDN}/6ad0a8ae399c9332d4f09cf9ad8e92946227464c-1848x1039.jpg`,
    article: "products",
    note: "The arrow: the new triggered-ability marker",
    trim: [29.4, 0, 29.4, 0],
  },
  {
    slug: "league-classic-art",
    src: `${CDN}/cea2d36d33b4515338100b5cca50fad11bc1fb52-1728x972.jpg`,
    article: "products",
    note: "Art inspired by League Classic, coming in Legacy",
  },
  {
    slug: "proving-grounds-2",
    src: `${CDN}/0cefdc0cb8850d29a5e14bc6ee31a880395eeef2-3840x2160.jpg`,
    article: "products",
    note: "Proving Grounds, 2nd Edition",
    trim: [0, 14.1, 0, 0],
  },
  {
    slug: "reckoning-hero",
    src: `${CDN}/014147566751abcc4bb07de4929b650f1cf292e4-1478x832.jpg`,
    article: "products",
    note: "The Reckoning key art",
  },
  {
    slug: "reckoning-champions",
    src: `${CDN}/50f33dd632abfa80b73ef8ee004fddc7df31a7d7-3456x1944.jpg`,
    article: "products",
    note: "Champions of The Reckoning",
  },
  {
    slug: "reckoning-card",
    src: `${CDN}/9b1cad5e626010a511e469424be4eab36b8a8db1-1039x489.jpg`,
    article: "products",
    note: "A card from The Reckoning",
    trim: [32.6, 0, 32.5, 0],
  },
  {
    slug: "set8-concept-a",
    src: `${CDN}/0697557833deed4e51560befe3fc68fee55c2b1f-1478x832.jpg`,
    article: "products",
    note: "Set 8 concept art, from the in-person concept push",
  },
  {
    slug: "set8-concept-b",
    src: `${CDN}/981398d2368f5cc8a7bad5f95487e8e194b6b9b1-1478x832.jpg`,
    article: "products",
    note: "Set 8 concept art, from the in-person concept push",
  },
  {
    slug: "set9-teaser-a",
    src: `${CDN}/6c46127b166a7764279873f5dc298505f0d9200d-1478x832.jpg`,
    article: "products",
    note: "Set 9 teaser art",
  },
  {
    slug: "set9-teaser-b",
    src: `${CDN}/26296e6affcad7e56d4d980017f34154b9aef79b-1478x832.jpg`,
    article: "products",
    note: "Set 9 teaser art",
  },

  // ── 2026 Regional Championship Info ───────────────────────────────────────
  {
    slug: "rc-participation",
    src: `${CDN}/54edc525a36df7ffbd4a3dc46f529d499110a203-1920x1080.png`,
    article: "regionals",
    note: "Participation package: commemorative playmat and promo card",
    trim: [29.3, 0, 29.3, 0],
  },
  {
    slug: "rc-day2",
    src: `${CDN}/567301b3d8a156fc0bb8010f66f28d0d52fec20c-1920x1080.png`,
    article: "regionals",
    note: "Day 2 exclusive promo card",
    trim: [29.3, 0, 29.3, 0],
  },
  {
    slug: "rc-top8",
    src: `${CDN}/e4f37441f379f725480b56eaa8047b9c2df60fb6-1920x1080.png`,
    article: "regionals",
    note: "Top 8 exclusive playmat and promo card",
    trim: [0.6, 14.1, 0.6, 14.0],
  },
  {
    slug: "rc-champion",
    src: `${CDN}/86a65816f0430c3ab6c25b1653ca16b4e63b1c6c-1920x1080.png`,
    article: "regionals",
    note: "Champion exclusive playmat and promo",
    trim: [1.8, 12.4, 1.2, 12.4],
  },
  {
    slug: "rc-first-look",
    src: `${CDN}/ca02b414d14b8e3ed783496e7bf1263322c7578e-1039x991.jpg`,
    article: "regionals",
    note: "First look at the Regional Championship rewards",
    trim: [15.3, 0, 15.2, 0],
  },

  // ── August 2026 State of Play ─────────────────────────────────────────────
  {
    slug: "sop-future",
    src: `${CDN}/8468e87bba8eb8332dab8ac8c58b147da574c70a-1478x832.jpg`,
    article: "stateofplay",
    note: "Organized play, looking forward",
  },
  {
    slug: "sop-premier-ladder",
    src: `${CDN}/ce87d2c5e2bf6b122b85fd70e8c582199b5abeaf-1478x832.jpg`,
    article: "stateofplay",
    note: "The Premier Play ladder",
  },
  {
    slug: "sop-local",
    src: `${CDN}/617b19e1ab090cd34f8762e434b854e53f444908-1478x832.jpg`,
    article: "stateofplay",
    note: "Local organized play",
  },
];
