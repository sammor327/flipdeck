// Serializable props for the DailyMovers composition. Uses `type` (not
// interface) so it satisfies Remotion's Record<string, unknown> constraint.

export type VideoMover = {
  name: string;
  setName: string;
  setCode: string;
  collectorNumber: string;
  rarity: string;
  finish: string;
  /** Scene chip: "GAINER" / "DROP" direction + rank, and the category tag. */
  directionLabel: "GAINER" | "DROP";
  categoryLabel: string;
  rank: number;
  price: number;
  movePct: number;
  /** Timestamped price series (epoch ms) for the chart. */
  series: { t: number; p: number }[];
  /** Inlined art (data URI) or null → generated card face. */
  artDataUri: string | null;
};

/** One row of the outro's recap lists. */
export type RecapEntry = {
  name: string;
  price: number;
  movePct: number;
};

export type MoversVideoProps = {
  gameSlug: string;
  dateLabel: string;
  movers: VideoMover[];
  /** Gainers/losers for the recap outro (top 4↑ / 2↓ shown). */
  recap: { gainers: RecapEntry[]; losers: RecapEntry[] };
  /** Rift Registry events the weighting drew on (outro credit). */
  metaEvents: string[];
};

// Series timestamps for the studio sample: daily points ending 2026-07-10.
const DAY = 24 * 3600 * 1000;
const SAMPLE_T0 = Date.UTC(2026, 6, 3, 12);
const sampleSeries = (prices: number[]) => prices.map((p, i) => ({ t: SAMPLE_T0 + i * DAY, p }));

/**
 * Default props so `npx remotion studio` previews something faithful without a
 * database — a snapshot of real dev-DB movers (2026-07-10).
 */
export const SAMPLE_PROPS: MoversVideoProps = {
  gameSlug: "riftbound",
  dateLabel: "Saturday, July 11, 2026",
  metaEvents: ["RQ-UTR-2026", "RQ-VAN-2026", "RQ-ATL-2026"],
  // Shape mirrors real output: gainers/losers, play-weighted (values sampled).
  recap: {
    gainers: [
      { name: "Kai'Sa - Survivor", price: 80.67, movePct: 12.4 },
      { name: "Yasuo - Windrider", price: 12.4, movePct: 9.6 },
      { name: "Vex - Apathetic (Alternate Art)", price: 28.39, movePct: 7.1 },
      { name: "Rengar - Trophy Hunter", price: 21.67, movePct: 5.2 },
    ],
    losers: [
      { name: "Last Rites", price: 33.56, movePct: -8.4 },
      { name: "Dazzling Aurora", price: 43.53, movePct: -5.1 },
    ],
  },
  movers: [
    {
      name: "Kai'Sa - Survivor",
      setName: "Origins",
      setCode: "OGN",
      collectorNumber: "39",
      rarity: "Legendary",
      finish: "nonfoil",
      directionLabel: "GAINER",
      categoryLabel: "PLAYABLE",
      rank: 1,
      price: 80.67,
      movePct: 12.4,
      series: sampleSeries([70.1, 71.2, 71.0, 72.3, 72.8, 74.1, 78.0, 80.67]),
      artDataUri: null,
    },
    {
      name: "Yasuo - Windrider",
      setName: "Origins",
      setCode: "OGN",
      collectorNumber: "205",
      rarity: "Epic",
      finish: "nonfoil",
      directionLabel: "GAINER",
      categoryLabel: "PLAYABLE",
      rank: 2,
      price: 12.4,
      movePct: 9.6,
      series: sampleSeries([11.1, 11.2, 11.05, 11.3, 11.28, 11.15, 11.31, 12.4]),
      artDataUri: null,
    },
    {
      name: "Vex - Apathetic (Alternate Art)",
      setName: "Unleashed",
      setCode: "UNL",
      collectorNumber: "150a",
      rarity: "Showcase",
      finish: "foil",
      directionLabel: "GAINER",
      categoryLabel: "COLLECTABLE",
      rank: 3,
      price: 28.39,
      movePct: 7.1,
      series: sampleSeries([26.1, 26.4, 26.2, 26.9, 27.0, 27.3, 27.8, 28.39]),
      artDataUri: null,
    },
    {
      name: "Last Rites",
      setName: "Spiritforged",
      setCode: "SFD",
      collectorNumber: "150",
      rarity: "Epic",
      finish: "nonfoil",
      directionLabel: "DROP",
      categoryLabel: "PLAYABLE",
      rank: 1,
      price: 33.56,
      movePct: -8.4,
      series: sampleSeries([37.2, 36.9, 36.4, 36.0, 35.5, 35.1, 34.8, 33.56]),
      artDataUri: null,
    },
  ],
};
