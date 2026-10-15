// Every claim the 2v2 graphics make, as data. Sourced from the "Only 2v2 Video
// You'll Ever Need" script — nothing here is inferred beyond the script except
// the 1v1 column of the cheat sheet (base-game battlefield count and score
// target), which the script itself contrasts against.
//
// Remotion-free by design: the graphics render this, and a rules erratum is a
// props edit rather than a component rewrite.

export interface Need {
  count: string;
  label: string;
  detail: string;
}

export interface DiffRow {
  label: string;
  solo: string;
  duo: string;
  /** Highlight the 2v2 side — the rows a 1v1 player must actively relearn. */
  changed: boolean;
}

export interface Step {
  title: string;
  detail?: string;
}

export interface Seat {
  /** "T1" / "T2" — which team the seat belongs to. */
  team: 1 | 2;
  /** "A" / "B" — the seat the team assigned during setup. */
  slot: "A" | "B";
}

export interface Rule {
  text: string;
  /** allow → green tick, deny → red cross, note → neutral bullet. */
  tone: "allow" | "deny" | "note";
}

export interface Route {
  name: string;
  detail: string;
}

export interface LegendRef {
  name: string;
  /** Role descriptors, quoted from the script — never an inferred domain. */
  tags: string[];
  /** Slug in cards.generated.ts; omit (or leave unsynced) to fall back to the text plate. */
  card?: string;
}

export interface Pairing {
  carry: string;
  support: string;
  payoff: string;
  /** Card art for the row — the carry where it exists, else the support. */
  card?: string;
}

export interface Tip {
  title: string;
  detail: string;
  /** Card slugs illustrating the tip, shown as thumbnails inside its card. */
  cards?: string[];
}

export interface TwosProps {
  showTitle: string;
  showSubtitle: string;
  eventName: string;

  needs: Need[];
  diff: DiffRow[];

  battlefieldCount: number;
  pointsToWin: number;
  soloPointsToWin: number;
  pointsPerTurn: number;

  setupSteps: Step[];
  /** Turn order, in the fixed alternating sequence. */
  seats: Seat[];

  firstTurn: { seat: string; effect: string; tone: "allow" | "deny" }[];

  invitedPlays: string[];
  /** Card slugs, positionally matched to invitedPlays. */
  invitedPlayCards: string[];
  invitationRule: string;
  invitationException: string;

  scoringDqRule: string;
  scoringDqCode: string;

  friendlyDefinition: string;
  friendlyExamples: string[];
  friendlyCards: string[];
  yourDefinition: string;
  yourExamples: string[];
  yourCards: string[];

  controlRules: Rule[];
  winningPointRoutes: Route[];
  winningPointNote: string;

  supportBrief: string;
  carryBrief: string;
  philosophyCaveat: string;

  exampleSupport: LegendRef;
  exampleCarry: LegendRef;
  /** The two cards the pairing is actually built around. */
  exampleEnablerCard: string;
  exampleFinisherCard: string;
  exampleBeats: string[];
  exampleFinisher: string;
  exampleProof: string;

  supports: LegendRef[];
  supportDomainNote: string;
  pairings: Pairing[];

  doubleDownBrief: string;
  doubleDownUpside: string[];
  doubleDownDownside: string[];
  doubleDownExample: {
    name: string;
    how: string;
    cards: string[];
    /** Card slugs shown alongside the example — the two legends and the payoffs. */
    cardSlugs: string[];
    weakness: string;
  };

  weBallHeadline: string;
  weBallBody: string;

  tips: Tip[];

  /**
   * staticFile()-relative music bed for the stitched reel. Optional: the reel
   * renders silent without it, so a fresh clone still builds even though the
   * licensed track lives under the gitignored public/shorts-src/.
   */
  musicSrc?: string;
}

export const TWOS: TwosProps = {
  showTitle: "2V2",
  showSubtitle: "EVERY RULE THAT CHANGES",
  eventName: "RIFTBOUND · 2V2",

  needs: [
    { count: "2", label: "Decks", detail: "One for you, one for your partner." },
    { count: "2", label: "Unique legends", detail: "You and your partner can't share one." },
    { count: "6", label: "Battlefields", detail: "Three each — all six different." },
  ],

  diff: [
    { label: "Players", solo: "2", duo: "4", changed: true },
    { label: "Battlefields", solo: "2", duo: "3", changed: true },
    { label: "Points to win", solo: "8", duo: "11", changed: true },
    { label: "Points per turn", solo: "up to 2", duo: "up to 3", changed: true },
    { label: "Points", solo: "yours", duo: "shared with your partner", changed: true },
    { label: "Private information", solo: "hidden", duo: "open with your partner", changed: true },
  ],

  battlefieldCount: 3,
  pointsToWin: 11,
  soloPointsToWin: 8,
  pointsPerTurn: 3,

  setupSteps: [
    { title: "Reveal legends" },
    { title: "Determine player order", detail: "Each team picks its A and B player." },
    { title: "Sideboard" },
    { title: "Determine turn order" },
    {
      title: "Determine battlefields",
      detail: "The player going first removes theirs. Everyone else selects one of theirs at random.",
    },
  ],

  seats: [
    { team: 1, slot: "A" },
    { team: 2, slot: "A" },
    { team: 1, slot: "B" },
    { team: 2, slot: "B" },
  ],

  firstTurn: [
    { seat: "PLAYER GOING FIRST", effect: "Does not draw on their first turn", tone: "deny" },
    { seat: "PLAYER GOING LAST", effect: "Still channels an additional rune", tone: "allow" },
  ],

  invitedPlays: ["Yasuo — legend ability", "Heart of Dark Ice", "Time Warp"],
  invitedPlayCards: ["yasuo", "heart-of-dark-ice", "time-warp"],
  invitationRule: "Your teammate must invite you, and you use their priority.",
  invitationException: "You can't hide cards on your teammate's turn.",

  scoringDqRule:
    "If your teammate controls a battlefield at the start of your beginning phase, you are disqualified from scoring it on your turn.",
  scoringDqCode: "484.8.b",

  friendlyDefinition: "Yours OR your teammate's",
  friendlyExamples: ["Yasuo", "Ride the Wind", "Mask of Foresight"],
  friendlyCards: ["yasuo", "ride-the-wind", "mask-of-foresight"],
  yourDefinition: "Only what you control",
  yourExamples: ["On the Hunt"],
  yourCards: ["on-the-hunt"],

  controlRules: [
    { text: "Hide cards at a battlefield your teammate controls", tone: "deny" },
    { text: "Move to a battlefield controlled by your teammate's units", tone: "deny" },
    { text: "Equip gear to your teammate's units", tone: "deny" },
  ],

  winningPointRoutes: [
    { name: "HOLD", detail: "Keep a battlefield all the way around the table." },
    { name: "ALTERNATIVE MEANS", detail: "Score points off a card effect instead." },
    { name: "CONQUER", detail: "Score every battlefield you could score this turn." },
  ],
  winningPointNote:
    "Battlefields occupied by your teammate are exempt — you don't need to score them to win by conquer.",

  supportBrief: "Utility, combat tricks, counterspells, movement. Holds up runes and protects the plan.",
  carryBrief: "Strong units, powerful legend abilities, chosen champions — or pure synergy with the support.",
  philosophyCaveat: "Not a law, and not the only way to play — but a strong place to start.",

  exampleSupport: { name: "YASUO", tags: ["Utility", "Movement", "Holds up runes"], card: "yasuo" },
  exampleCarry: { name: "MASTER YI", tags: ["Global effect", "Single-unit focus"], card: "master-yi" },
  exampleEnablerCard: "ruin-runner",
  exampleFinisherCard: "yasuo-windrider",
  exampleBeats: [
    "Yasuo holds runes to move Yi's units on Yi's turn.",
    "Yi's effect is global — it also buffs Yasuo's units.",
    "Yi unlocks Ruin Runner from the Body domain.",
    "Protected and mobile, that Ruin Runner controls the early and mid game.",
  ],
  exampleFinisher:
    "Yasuo Windrider generates extra points — so the pair can close without a hold or multiple conquers.",
  exampleProof: "Multiple wins in the Sunday 2v2 events at RQs.",

  supports: [
    { name: "KAI'SA", tags: ["Removal", "Cheats large cards"], card: "kaisa" },
    { name: "RENATA", tags: ["Removal", "Points", "Inevitability"], card: "renata" },
    { name: "LILLIA", tags: ["Counterspells", "Early scoring"], card: "lillia" },
    { name: "MISS FORTUNE", tags: ["Mobility", "Hand disruption"], card: "miss-fortune" },
  ],
  supportDomainNote:
    "Most Green or Purple legends can support — those card pools are deep in combat tricks, counterspells and mobility.",

  pairings: [
    { carry: "LEBLANC", support: "MISS FORTUNE", payoff: "Ganking lets the Images run rampant.", card: "leblanc" },
    { carry: "AURORA", support: "PROMISING FUTURE", payoff: "Partner digs for Aurora as fast as possible.", card: "aurora" },
    { carry: "ORNN", support: "IRELIA / YASUO", payoff: "Doomstack a Forge God, then move it around.", card: "forge-god" },
    { carry: "HOOK REK'SAI", support: "LILLIA", payoff: "Sprites plus counterspells protect an infinite setup.", card: "reksai" },
  ],

  doubleDownBrief: "Two legends, two decks, one shared goal — and cards that push both of you toward it.",
  doubleDownUpside: [
    "Both decks benefit from the battlefields you bring.",
    "Both decks benefit from your combat tricks and anthems.",
    "Each deck becomes the most powerful version of itself.",
  ],
  doubleDownDownside: [
    "Extra weak to counter-strategies.",
    "A lot less flexible in general.",
    "Neither deck covers the other's weakness.",
  ],
  doubleDownExample: {
    name: "PYKE / EZREAL HANDRIP",
    how: "Both decks strip the opponent's hand, and bounce whichever spirit they find first to get online faster.",
    cards: ["Bewitching Spirit", "Pack of Wonders", "Other bounce effects"],
    cardSlugs: ["pyke", "ezreal", "bewitching-spirit", "pack-of-wonders"],
    weakness: "Struggles against decks that draw a lot of cards or build value on board.",
  },

  weBallHeadline: "F*** IT, WE BALL",
  weBallBody:
    "This mode is primarily for fun. Pick up whatever decks look fun, or whatever dumb idea you have, and get playing.",

  tips: [
    {
      title: "Play slow-speed spells late",
      detail: "Information is king. Holding them for your teammate's turn buys you the most time to react.",
    },
    {
      title: "Look for alternative win cons",
      detail: "The winning point is hard in four-player. Extra points that don't derail your plan are invaluable.",
    },
    {
      title: "Read your cards carefully",
      detail: "Party Favors and King's Edict get much better. Baited Hook gains whole new synergies.",
      cards: ["party-favors", "kings-edict", "baited-hook"],
    },
    {
      title: "Communication is everything",
      detail: "You can't discuss every line and keep up with the clock — but two heads are better than one.",
    },
  ],
};
