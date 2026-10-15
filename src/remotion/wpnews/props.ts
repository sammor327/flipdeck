// Content for the Winning Point August 2026 news graphics set.
//
// Every string here is sourced from one of the six Riot announcement articles
// published 2026-08 (see SOURCES below). Nothing is inferred: where an article
// gives a number, a date or a phrase, that is what appears on the plate. The
// components in graphics-*.tsx are pure presentation over this object, so a
// correction is a one-line edit here and a re-render.
//
// House style: no em dashes in on-screen copy (colons, commas, periods only).

export const SOURCES = {
  stateOfTheGame:
    "playriftbound.com/news/announcements/august-2026-state-of-the-game",
  products: "playriftbound.com/news/announcements/products-and-sets-into-2027",
  roadmap: "playriftbound.com/news/announcements/august-2026-roadmap",
  creators: "playriftbound.com/news/announcements/riftbounds-creators-in-2027",
  regionals: "playriftbound.com/news/organizedplay/2026-regional-championship-info",
  stateOfPlay: "playriftbound.com/news/organizedplay/august-2026-state-of-play",
} as const;

export interface Fact {
  label: string;
  value: string;
}

export interface AgendaItem {
  /** Section number shown in the pill. */
  n: number;
  title: string;
  detail: string;
}

export interface SetSpec {
  name: string;
  code: string;
  /** Total card count. */
  cards: number;
  /** Of which Showcase treatments. */
  showcase: number;
  prerift: string;
  release: string;
  legends: string[];
  /** Trailing "and four more champions"-style note, when the article gives one. */
  legendsMore?: string;
  products: string[];
  /** One-line hook for the headline row. */
  hook: string;
}

export interface RoadmapMonth {
  month: string;
  entries: { date: string; text: string; tone?: "set" | "op" | "product" }[];
}

export interface Payout {
  place: string;
  amount: number;
}

export interface EventRow {
  date: string;
  name: string;
  place: string;
  /** Marks the majors so the calendar plate can weight them. */
  major?: boolean;
}

export interface OpChange {
  name: string;
  detail: string;
  tone: "new" | "renamed" | "retired" | "same";
}

export interface QuoteRow {
  topic: string;
  quote: string;
  who: string;
}

export interface WPNewsProps {
  episode: string;
  agenda: AgendaItem[];

  // ── Packs and draft ───────────────────────────────────────────────────────
  packBefore: Fact[];
  packAfter: Fact[];
  packNotes: string[];
  draftPoints: string[];
  draftQuote: string;
  templating: { name: string; detail: string }[];
  lineup2027: { name: string; date: string }[];

  // ── Sets ──────────────────────────────────────────────────────────────────
  set5: SetSpec;
  set6: SetSpec;
  set7: SetSpec;
  laterSets: { name: string; window: string; theme: string; notes: string[] }[];
  provingGrounds: Fact[];

  // ── Products ──────────────────────────────────────────────────────────────
  secretGarden: { price: string; contents: string[]; events: string[] };
  t1Bundle: Fact[];
  t1Note: string;
  giftOfTheRift: { release: string; contents: string[]; note: string };

  // ── Organized play ────────────────────────────────────────────────────────
  euRegional: Fact[];
  euSchedule: { day: string; detail: string }[];
  euRewards: string[];
  payouts: Payout[];
  prizePool: number;
  otherRegionals: { name: string; detail: string }[];
  events: EventRow[];
  opChanges: OpChange[];
  opNotes: string[];

  // ── Creators ──────────────────────────────────────────────────────────────
  creatorTiers: { name: string; detail: string }[];
  creatorNotes: string[];

  // ── State of the Game ─────────────────────────────────────────────────────
  quotes: QuoteRow[];

  roadmap: RoadmapMonth[];
}

export const WPNEWS: WPNewsProps = {
  episode: "August 2026 news dump",

  agenda: [
    { n: 1, title: "State of the Game", detail: "Bans, 2v2, digital, languages, serialization" },
    { n: 2, title: "Products and Sets into 2027", detail: "Radiance through Set 9, plus the pack change" },
    { n: 3, title: "August Roadmap", detail: "Every date from now to The Reckoning" },
    { n: 4, title: "Regional Championship info", detail: "Stuttgart, $50,000, Worlds invites" },
    { n: 5, title: "State of Play", detail: "The 2027 organized play rebuild" },
    { n: 6, title: "Creators in 2027", detail: "How Riot is working with creators" },
  ],

  // ── Packs ─────────────────────────────────────────────────────────────────
  // Riot: "Starting with Legacy we are replacing a Common card slot in booster
  // packs with a slot dedicated to being either a Legend or a Battlefield, at
  // roughly a 50/50 frequency."
  packBefore: [
    { label: "Commons", value: "7" },
    { label: "Uncommons", value: "3" },
    { label: "Rares", value: "2" },
    { label: "Legend slot", value: "None" },
  ],
  packAfter: [
    { label: "Commons", value: "6" },
    { label: "Uncommons", value: "3" },
    { label: "Rares", value: "2" },
    { label: "Legend or Battlefield", value: "1" },
  ],
  packNotes: [
    "The new slot is a Legend or a Battlefield at roughly 50/50 frequency.",
    "Legends stay common enough for new players without eating a slot you wanted something else in.",
    "Showcase Legends and Battlefields still come out of the Overnumber slot, not the new one.",
    "Applies from Legacy onward, so Radiance packs are unchanged.",
  ],

  draftPoints: [
    "Mechanics built with synergies between champions, so picks actually compound.",
    "Signpost cards at lower rarities to telegraph what each strategy wants.",
    "The new Legend or Battlefield slot feeds limited as well as constructed.",
    "346 cards is the biggest pool yet, and 93 of them are Showcase.",
  ],
  draftQuote:
    "Legacy is our first set that we're hanging our hat on as a Riftbound set built for drafting.",

  templating: [
    {
      name: "The arrow",
      detail: "The most striking visual change to rules text. It marks a triggered ability, so you can see at a glance what fires and what does not.",
    },
    {
      name: "Grey backing",
      detail: "A new grey backing behind target backers. Riot's fix for a clarity problem that would otherwise have needed more rules text.",
    },
    {
      name: "New unit templating",
      detail: "The same changes shown on a real Legacy unit, so you can read the before and after in one card.",
    },
    {
      name: "The Minion",
      detail: "A new unit card going into store Rune Kits, meant for players to take the way they take runes.",
    },
  ],

  lineup2027: [
    { name: "Legacy", date: "Jan 29, 2027" },
    { name: "The Reckoning", date: "Apr 30, 2027" },
    { name: "Set 8", date: "Q3 2027" },
    { name: "Set 9", date: "Q4 2027" },
  ],

  // ── Sets ──────────────────────────────────────────────────────────────────
  set5: {
    name: "Radiance",
    code: "RAD",
    cards: 180,
    showcase: 66,
    prerift: "Oct 16 to 22, 2026",
    release: "Oct 23, 2026",
    legends: ["Seraphine", "Ziggs", "Jarvan IV", "Ekko", "Evelynn"],
    legendsMore: "plus four more champions",
    products: [
      "Booster packs and displays",
      "Seraphine vs. Evelynn Showdown Decks",
      "Vault Bundle",
      "Pre-Rift kits",
    ],
    hook: "Launches in English, Chinese and French on the same day.",
  },
  set6: {
    name: "Legacy",
    code: "LGC",
    cards: 346,
    showcase: 93,
    prerift: "Jan 22 to 28, 2027",
    release: "Jan 29, 2027",
    legends: [
      "Ashe",
      "Garen",
      "Heimerdinger",
      "Illaoi",
      "Karma",
      "Lux",
      "Tryndamere",
      "Vladimir",
    ],
    legendsMore: "plus four more champions",
    products: [
      "Booster packs and displays",
      "Champion Decks: Tryndamere, Ashe, Lux, Garen",
      "Vault Bundle",
      "Pre-Rift kits",
    ],
    hook: "The draft set, the pack change, and League Classic art.",
  },
  set7: {
    name: "The Reckoning",
    code: "REC",
    cards: 264,
    showcase: 67,
    prerift: "Apr 23 to 29, 2027",
    release: "Apr 30, 2027",
    legends: ["Aurelion Sol", "Cho'Gath", "Shyvana", "Vayne", "Zilean"],
    legendsMore: "plus four more champions",
    products: [
      "Booster packs and displays",
      "Champion Decks: Shyvana, Vayne",
      "Vault Bundle",
      "Pre-Rift kits",
    ],
    hook: "Awaken the Ancients: League's largest champions.",
  },

  laterSets: [
    {
      name: "Set 8",
      window: "Q3 2027",
      theme: "Bandle City and the Yordles",
      notes: [
        "Whimsical and magical mischief.",
        "First in-person concept art collaboration with multiple artists.",
        "Name is not finalized yet.",
      ],
    },
    {
      name: "Set 9",
      window: "Q4 2027",
      theme: "Teaser imagery only",
      notes: ["No card count, no legends, no theme confirmed.", "Riot released art and nothing else."],
    },
  ],

  provingGrounds: [
    { label: "Release", value: "Feb 19, 2027" },
    { label: "Code", value: "PG2" },
    { label: "Price", value: "$40" },
    { label: "Languages", value: "EN, CN, FR, KR" },
    { label: "Champion decks", value: "Heimerdinger, Karma, Vladimir, Illaoi" },
    { label: "Also inside", value: "4 oversized battlefields, 4 paper playmats, 4 chibi score trackers, rulebook" },
  ],

  // ── Products ──────────────────────────────────────────────────────────────
  secretGarden: {
    price: "$70",
    contents: [
      "3 alt-art cards: Ivern, Lillia, Ultrasoft Poro",
      "5 alt-art tokens",
      "2 sleeve packs",
      "2 full-art postcards",
      "3 Unleashed boosters",
    ],
    events: ["RQ Barcelona", "RQ Singapore", "PAX West", "RQ Los Angeles"],
  },

  t1Bundle: [
    { label: "Drawing window", value: "Aug 14 to 17, 2026" },
    { label: "Bundle ships", value: "October 2026" },
    { label: "How to get it", value: "Registration drawing, not a store release" },
    { label: "Why it matters", value: "The only Riftbound product with serialized cards" },
  ],
  t1Note:
    "Riot on whether serialization spreads to boosters: no plans to put serialization on cards in booster packs, and they won't say never, but it is not something they will do lightly.",

  giftOfTheRift: {
    release: "Dec 4, 2026",
    contents: [
      "16 boosters: 3x Origins, Spiritforged, Unleashed and Vendetta, 4x Radiance",
      "36 foil runes",
      "Alt-art Akali promo",
      "100 Akali sleeves",
      "2000-card storage box",
    ],
    note: "English and Chinese, at local game stores and mass retail.",
  },

  // ── Organized play ────────────────────────────────────────────────────────
  euRegional: [
    { label: "When", value: "Nov 6 to 8, 2026" },
    { label: "Where", value: "Hall H, Messe Stuttgart, Germany" },
    { label: "Format", value: "Standard, with Radiance legal" },
    { label: "Who is in", value: "Top 64 from Regional Qualifiers" },
    { label: "Invites", value: "Transferable across regions" },
  ],
  euSchedule: [
    { day: "Friday", detail: "6 rounds of Swiss" },
    { day: "Saturday", detail: "6 more rounds, 12+ match points make Day 2" },
    { day: "Sunday", detail: "Top 8 single elimination" },
  ],
  euRewards: [
    "Every competitor: participation package with a commemorative playmat and a promo card.",
    "Day 2: additional promo cards.",
    "Top 8: exclusive playmat and promo.",
    "Top 8 also earn an invite to Riftbound Worlds.",
  ],
  prizePool: 50000,
  payouts: [
    { place: "1st", amount: 10000 },
    { place: "2nd", amount: 5000 },
    { place: "3rd to 4th", amount: 2500 },
    { place: "5th to 8th", amount: 1500 },
    { place: "9th to 16th", amount: 1000 },
    { place: "17th to 32nd", amount: 500 },
    { place: "33rd to 64th", amount: 250 },
  ],
  otherRegionals: [
    { name: "North America", detail: "Dec 11 to 13, Convergence Fest, Las Vegas" },
    { name: "China", detail: "256-player invitational plus a 1,500+ open, replacing the Radiance Major" },
  ],

  events: [
    { date: "Aug 7 to 9", name: "Ottawa Showdown", place: "Gatineau, QC" },
    { date: "Aug 15 to 16", name: "Geek Culture Showdown", place: "Auckland, NZ" },
    { date: "Aug 15 to 16", name: "Battle Bear Showdown", place: "Speyer, DE" },
    { date: "Aug 15 to 16", name: "Gen.G Esports Showdown", place: "Los Angeles, CA" },
    { date: "Aug 21 to 23", name: "RQ Barcelona", place: "Barcelona, ES", major: true },
    { date: "Aug 22 to 23", name: "NRG Events Showdown", place: "Milwaukee, WI" },
    { date: "Sep 4 to 6", name: "RQ Singapore", place: "Singapore", major: true },
    { date: "Sep 4 to 7", name: "PAX West", place: "Seattle, WA" },
    { date: "Sep 11 to 13", name: "SCG Con Showdown", place: "Baltimore, MD" },
    { date: "Sep 11 to 13", name: "Lucca Comics Showdown", place: "Lucca, IT" },
    { date: "Sep 19 to 20", name: "Charlie's Collectible Showdown", place: "Houston, TX" },
    { date: "Sep 25 to 27", name: "RQ Los Angeles", place: "Los Angeles, CA", major: true },
    { date: "Oct 1 to 4", name: "Frontline Open", place: "Las Vegas, NV" },
    { date: "Oct 3 to 4", name: "Spell Nexus Showdown", place: "Murcia, ES" },
    { date: "Oct 23 to 24", name: "Laughing Dragon Showdown", place: "Sacramento, CA" },
    { date: "Oct 30 to Nov 1", name: "CoolStuffCon Showdown", place: "Orlando, FL" },
  ],

  opChanges: [
    {
      name: "Summoner Skirmish",
      detail: "Retired after Radiance. It tried to be a local championship and a competitive on-ramp at once, and the unused byes showed it was neither.",
      tone: "retired",
    },
    {
      name: "Nexus Cup",
      detail: "New monthly local tournament. Celebrates community competition without pushing you onto the competitive ladder.",
      tone: "new",
    },
    {
      name: "Riftbound Challenge Series",
      detail: "New entry point to competitive play. This is what actually replaces Summoner Skirmish.",
      tone: "new",
    },
    {
      name: "Riftbound Regionals",
      // The article prose and Riot's own ladder graphic disagree on cadence,
      // and the graphic is on this same plate, so say so rather than pick one.
      detail: "Regional Qualifiers, renamed. The article says 3 to 4 per set, Riot's own ladder graphic says three.",
      tone: "renamed",
    },
    {
      name: "Riftbound Continentals",
      detail: "Successor to Regional Championships. One per set in four marquee cities, with an open Day 1 into a Saturday and Sunday main event.",
      tone: "renamed",
    },
    {
      name: "Nexus Nights and Pre-Rift",
      detail: "Unchanged. Weekly community play, and first-to-play on release week.",
      tone: "same",
    },
  ],
  opNotes: [
    "Events move from Carde.io to PlayRiftbound.com starting Sept 14, 2026.",
    "Third-party Showdown Series events stay on Carde.io through 2026.",
    "Unused 2026 byes stay valid through 2027 at Regional Qualifiers and Riftbound Regionals.",
    "No 2027 dates are locked yet. Riot says details are coming with time to plan.",
  ],

  // ── Creators ──────────────────────────────────────────────────────────────
  creatorTiers: [
    {
      name: "Preview Season Partners",
      detail: "Product ahead of launch, plus inside access to cards and combos. Apply per set through the link in each set Overview article.",
    },
    {
      name: "Contract opportunities",
      detail: "Mechanics explainers and event activations, case by case. Riot's own words: rare, and always different.",
    },
    {
      name: "Event creators",
      detail: "Badges at Riftbound Regionals, plus independent activations like Trivia and Meet & Beats.",
    },
    {
      name: "Cosplayers and casters",
      detail: "Dedicated application forms, considered for Regional Qualifiers and Riftbound Continentals.",
    },
  ],
  creatorNotes: [
    "Applications open for every set. Applying does not mean you are selected.",
    "Riot is not joining the RPP yet while they work out how to work with creators.",
    "No tiered membership structure was announced.",
    "On-site creator management is shifting toward Continentals rather than individual Regionals.",
  ],

  // ── State of the Game ─────────────────────────────────────────────────────
  quotes: [
    {
      topic: "Bans",
      quote: "We expect to continue to ban cards. We will try to make it as few as possible.",
      who: "Dave Guskin",
    },
    {
      topic: "2v2",
      quote: "We have not spent enough time designing for and balancing Riftbound for 2v2 play.",
      who: "Dave Guskin",
    },
    {
      topic: "Serialization",
      quote: "We have no plans to put serialization on cards in booster packs.",
      who: "Nik Davidson",
    },
    {
      topic: "New languages",
      quote: "We're going to pause adding any more new languages in the short term.",
      who: "Chengran Chai",
    },
    {
      topic: "Digital",
      quote: "No, we do not have any announcements, but we are thinking about it.",
      who: "Dave Guskin",
    },
    {
      topic: "Player feedback",
      quote: "YES. Full stop. We are building this game WITH you.",
      who: "Dave Guskin",
    },
  ],

  // ── Roadmap ───────────────────────────────────────────────────────────────
  roadmap: [
    {
      month: "August 2026",
      entries: [
        { date: "7 to 9", text: "Ottawa Showdown", tone: "op" },
        { date: "14 to 17", text: "T1 Signature Set registration", tone: "product" },
        { date: "15 to 16", text: "Three Showdowns: Auckland, Speyer, Los Angeles", tone: "op" },
        { date: "17", text: "Vendetta Summoner Skirmish window 1", tone: "op" },
        { date: "21 to 23", text: "RQ Barcelona", tone: "op" },
        { date: "22 to 23", text: "Milwaukee Showdown", tone: "op" },
      ],
    },
    {
      month: "September 2026",
      entries: [
        { date: "4 to 6", text: "RQ Singapore", tone: "op" },
        { date: "4 to 7", text: "PAX West", tone: "op" },
        { date: "11 to 13", text: "Baltimore and Lucca Showdowns", tone: "op" },
        { date: "14", text: "Events move to PlayRiftbound.com", tone: "op" },
        { date: "25 to 27", text: "RQ Los Angeles, the final Regional Qualifier", tone: "op" },
        { date: "TBD", text: "Radiance previews begin", tone: "set" },
      ],
    },
    {
      month: "October 2026",
      entries: [
        { date: "1 to 4", text: "Frontline Las Vegas Open", tone: "op" },
        { date: "8", text: "Radiance rules updates", tone: "set" },
        { date: "9 to 11", text: "EVO France and PAX AUS", tone: "op" },
        { date: "16 to 22", text: "Radiance Pre-Rift", tone: "set" },
        { date: "23", text: "Radiance launch, plus French Vendetta", tone: "set" },
        { date: "Mid", text: "China's Vendetta Major", tone: "op" },
      ],
    },
    {
      month: "Nov to Dec 2026",
      entries: [
        { date: "Nov 6 to 8", text: "European Regional Championship, Stuttgart", tone: "op" },
        { date: "Nov 27 to 29", text: "Dreamhack Stockholm", tone: "op" },
        { date: "Dec 4", text: "Gift of the Rift Bundle", tone: "product" },
        { date: "Dec 4 to 6", text: "PAX Unplugged", tone: "op" },
        { date: "Dec 11 to 13", text: "Convergence Fest and NA Regional Championship", tone: "op" },
      ],
    },
    {
      month: "2027",
      entries: [
        { date: "Jan 22 to 28", text: "Legacy Pre-Rift", tone: "set" },
        { date: "Jan 29", text: "Legacy launch", tone: "set" },
        { date: "Feb", text: "Next State of the Game", tone: "op" },
        { date: "Feb 19", text: "Proving Grounds 2nd Edition", tone: "product" },
        { date: "Apr 23 to 29", text: "The Reckoning Pre-Rift", tone: "set" },
        { date: "Apr 30", text: "The Reckoning launch", tone: "set" },
      ],
    },
  ],
};
