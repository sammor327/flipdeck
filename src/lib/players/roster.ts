// The players the profile carousel covers, in posting order.
//
// Spellings are the ones Sam asked for on 2026-10-12, which is why "Gonkra"
// carries no team tag here although the Registry's current tag is
// "HXN Gonkra", and why Sehnbon reads "DSG Sehnbon" although the Registry has
// no tag for him yet. `ids` is every Registry player_id that is this person:
// Talion holds two (the Houston 2025 import minted a second id for the same
// "Fu Yu / Talion" entry), and the site does not merge them, so we do.

export interface RosterEntry {
  slug: string;
  ids: number[];
  name: string;
  /** Team tag as it appears in the Registry, e.g. "TSS". */
  team?: string;
  /** Team name spelled out under the handle, e.g. "Team Secret Sauce". */
  teamName?: string;
  /**
   * Legend played at an event the Registry has no legend for (its standings
   * row AND its decklist section are both blank there), keyed by event id,
   * e.g. { "RQ-BOL-2026": "Ezreal, Prodigal Explorer" }. Fills the timeline
   * dot and lets the Best Of check run for that row. Leave an event out to
   * draw a plain dot.
   */
  legends?: Record<string, string>;
}

/**
 * Tag expansions, from Sam (2026-10-12): Mice = Micelion, CTCG = Challenger TCG,
 * TSS = Team Secret Sauce, DSG = Disguised. ASC = Aspirant's Climb comes from the
 * Barcelona bag-check packaging and is not yet confirmed by Sam.
 */
export const TEAM_NAMES: Record<string, string> = {
  Mice: "Micelion",
  CTCG: "Challenger TCG",
  TSS: "Team Secret Sauce",
  DSG: "Disguised",
  ASC: "Aspirant's Climb",
};

export const ROSTER: RosterEntry[] = [
  { slug: "sinzari", ids: [95483], name: "Sinzari" },
  { slug: "gonkra", ids: [111729], name: "Gonkra" },
  { slug: "asc-jun", ids: [78197], name: "JUN", team: "ASC", teamName: TEAM_NAMES.ASC },
  { slug: "tss-noveggies", ids: [71436], name: "NoVeggies", team: "TSS", teamName: TEAM_NAMES.TSS },
  { slug: "dsg-sehnbon", ids: [179207], name: "Sehnbon", team: "DSG", teamName: TEAM_NAMES.DSG },
  { slug: "talion", ids: [202037, 205809], name: "Talion" },
  { slug: "arito", ids: [218848], name: "Arito" },
  // Second batch (Sam, 2026-10-12). Handles are the Registry's, minus the team
  // prefix; Collin Kaiser is the one name Sam typed in full. Collin holds three
  // ids: 152775 (CTCG Collin K), 224028 (Argan: Bologna, Las Vegas, a Lille
  // no-show) and 232818 (JuggernaughtCTCG, a Las Vegas no-show). 152775 and
  // 224028 carry the byte-identical headshot file, so the Registry's own photo
  // pipeline already treats them as one person; the site does not merge them.
  // Rocklho's NRW tag has no expansion on file yet.
  { slug: "prismaticism", ids: [98709], name: "Prismaticism", team: "DSG", teamName: TEAM_NAMES.DSG },
  { slug: "alanzq", ids: [135798], name: "Alanzq", team: "DSG", teamName: TEAM_NAMES.DSG },
  { slug: "squirtle", ids: [24330], name: "Squirtle", team: "MICE", teamName: TEAM_NAMES.Mice },
  { slug: "collin-kaiser", ids: [152775, 224028, 232818], name: "Collin Kaiser", team: "CTCG", teamName: TEAM_NAMES.CTCG },
  { slug: "dhawally", ids: [184755], name: "Dhawally" },
  { slug: "samdsherman", ids: [158620], name: "SamDSherman", team: "ASC", teamName: TEAM_NAMES.ASC },
  { slug: "themanland", ids: [38505], name: "TheManLand", team: "MICE", teamName: TEAM_NAMES.Mice },
  { slug: "dziden", ids: [202040], name: "DZiden", team: "CTCG", teamName: TEAM_NAMES.CTCG },
  { slug: "awesumrosum", ids: [97130], name: "AwesumRosum", team: "DSG", teamName: TEAM_NAMES.DSG },
  { slug: "rocklho", ids: [112818], name: "Rocklho", team: "NRW", teamName: "NRW" },
  // Third batch (Sam, 2026-10-12). "Eclipse" is a team prefix on the Registry
  // (EclipseCasanova, EclipseJaffa, Eclipse Trippy); its full name is unknown,
  // so it prints as itself.
  { slug: "factor", ids: [97640], name: "Factor", team: "Eclipse", teamName: "Eclipse" },
  { slug: "gorica", ids: [90656], name: "Gorica" },
  // Third batch (Sam, 2026-10-12). Ghosterdriver is a single id (Matthias Hupp,
  // no other id under that name or headshot) and carries no team tag anywhere.
  // Bologna (4th) and Vancouver have no legend in the standings row or the
  // decklist section; the Registry's manual_overrides.json lists the Bologna
  // one as a known gap awaiting a VOD lookup, so both dots stay plain.
  { slug: "ghosterdriver", ids: [106551], name: "Ghosterdriver" },
];
