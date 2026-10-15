// Every claim the Promising Future graphics make, as data. Sourced from the
// judge's "how to resolve Promising Future" article (Vendetta release crash
// course) — the errata text, the six steps, the chain walkthroughs and the
// strategy matrix are all quoted or condensed from it, nothing invented.
//
// Remotion-free by design: the graphics render this, and a rules erratum is a
// props edit rather than a component rewrite.

/** "A" / "B" / "C" / "D" in 1v1 and FFA; "A1" / "B1" / "A2" / "B2" in 2v2.
 *  The letter is the team — every A-seat is the Turn Player's side. */
export type SeatId = string;

export interface PlayerDef {
  seat: SeatId;
  title: string;
  sub: string;
  detail: string;
}

export interface Acronym {
  key: string;
  value: string;
}

export interface ModeOrder {
  mode: string;
  /** Turn order, starting with the Turn Player — also the reveal order. */
  turnOrder: SeatId[];
  note: string;
}

export interface Step {
  title: string;
  detail: string;
}

export type ItemKind = "card" | "spell" | "unit" | "trigger";

export interface ChainItemSpec {
  owner: SeatId;
  label: string;
  kind: ItemKind;
  /** `true` renders the article's `~` notation: dashed, not yet finalized. */
  pending?: boolean;
}

export interface ChainState {
  caption: string;
  /** Bottom → top, exactly like the article's `[B~, A~]` brackets. */
  items: ChainItemSpec[];
  /** Tick or cross the caption when a state is the "can / cannot" beat. */
  tone?: "allow" | "deny";
}

export interface Scenario {
  eyebrow: string;
  title: string;
  intro?: string;
  /** Board context needed to read the walkthrough (Example 4's three units). */
  board?: string[];
  states: ChainState[];
  punch: string;
  punchTone?: "brand" | "deny";
  footnote?: string;
  /** Card slugs decorating the graphic — skipped when art is unresolved. */
  cards?: string[];
}

export interface StrategyRow {
  text: string;
  tone: "allow" | "deny";
}

export interface StrategyColumn {
  heading: string;
  sub: string;
  rows: StrategyRow[];
}

export interface TldrColumn {
  heading: string;
  sub: string;
  rows: string[];
}

export interface Faq {
  q: string;
  a: string;
}

export interface PFProps {
  eventName: string;
  titleEyebrow: string;
  titleLines: string[];
  titleSub: string;
  heroCard: string;

  errata: string;
  errataNote: string;

  players: PlayerDef[];
  acronyms: Acronym[];
  modes: ModeOrder[];

  steps: Step[];

  revealClaim: string;
  revealDetail: string;

  buildChainWarning: string;
  buildChainTip: string;

  triggersClaim: string;
  triggersChain: ChainItemSpec[];
  triggersCards: string[];

  finalize: { heading: string; direction: string; rows: string[] };
  resolve: { heading: string; direction: string; rows: string[] };
  directionsPunch: string;
  /** The three-item chain drawn between the two direction panels. */
  directionsChain: ChainItemSpec[];

  scenarios: Record<string, Scenario>;

  strategy: StrategyColumn[];
  strategyNotes: string[];
  strategyCards: string[];

  tldr: TldrColumn[];
  tldrCallout: string;

  faqs: Faq[];
  faqFootnote: string;

  nightmareEyebrow: string;
  nightmareTitle: string;
  nightmareSub: string;
}

export const PF: PFProps = {
  eventName: "RIFTBOUND · PROMISING FUTURE",
  titleEyebrow: "JUDGE'S CRASH COURSE",
  titleLines: ["PROMISING", "FUTURE"],
  titleSub: "HOW TO RESOLVE THE CHAIN",
  heroCard: "promising-future",

  errata:
    "Each player looks at the top 5 cards of their Main Deck, banishes one of them, then recycles the rest. " +
    "Starting with the next player, each player plays those cards, ignoring Energy costs. (They must still pay Power costs.)",
  errataNote: "The errata matters: banish-then-recycle is an extra step that changes how you play around the card.",

  players: [
    { seat: "A", title: "TURN PLAYER", sub: "Played Promising Future", detail: "Known as Player A." },
    { seat: "B", title: "NEXT PLAYER", sub: "Next in turn order", detail: "The enemy in 1v1. Known as Player B." },
  ],
  acronyms: [
    { key: "WYPM", value: "“When you play me” trigger" },
    { key: "FFA", value: "Free for all" },
    { key: "~", value: "Pending item on the chain" },
  ],
  modes: [
    { mode: "1V1", turnOrder: ["A", "B"], note: "A plays Promising Future. B is the enemy." },
    { mode: "2V2", turnOrder: ["A1", "B1", "A2", "B2"], note: "A1 plays it, A2 is their partner." },
    { mode: "FFA", turnOrder: ["A", "B", "C", "D"], note: "A plays it. B, C and D are enemies." },
  ],

  steps: [
    { title: "Look at the top 5", detail: "Every player does this." },
    {
      title: "Banish one: that reveals it",
      detail: "In turn order, starting with the Turn Player. The Banishment Zone is public. Recycle the other four.",
    },
    {
      title: "Play the picks as PENDING",
      detail: "Starting with the Next Player, each card joins the chain. No Power paid, nothing resolves yet.",
    },
    {
      title: "Promising Future resolves",
      detail: "Play-triggers (Jhin, Lux) join the chain now, on top, as pending items.",
    },
    {
      title: "Finalize bottom → top",
      detail: "Pay Power, make choices. Units and gear enter the board now; their WYPMs stack on top.",
    },
    {
      title: "Resolve top → bottom",
      detail: "Chain items resolve one by one, and the priority window opens for Reactions.",
    },
  ],

  revealClaim: "Banishing is revealing",
  revealDetail:
    "The Banishment Zone is public, so the card each player picks is shown to the table the moment they pick it.",

  buildChainWarning: "Do NOT pay Power costs or resolve anything yet: build the chain first.",
  buildChainTip: "Physically pile the cards on top of one another in this order. The pile IS the chain.",

  triggersClaim:
    "Abilities that trigger from playing cards (Jhin, Lux) are added as pending items on top of the existing chain.",
  triggersChain: [
    { owner: "B", label: "B's pick", kind: "card", pending: true },
    { owner: "A", label: "A's pick", kind: "card", pending: true },
    { owner: "A", label: "Lux trigger", kind: "trigger", pending: true },
  ],
  triggersCards: ["jhin"],

  finalize: {
    heading: "FINALIZE",
    direction: "BOTTOM → TOP",
    rows: [
      "Next Player's item goes first",
      "Pay Power costs, make choices",
      "Units & gear resolve immediately and enter the board",
      "WYPM triggers join the chain on top",
    ],
  },
  resolve: {
    heading: "RESOLVE",
    direction: "TOP → BOTTOM",
    rows: [
      "Only after every item is finalized",
      "Topmost item resolves first, usually the Turn Player's",
      "Priority window opens for Reactions",
    ],
  },
  directionsPunch: "Two passes, opposite directions. Do not confuse them.",
  directionsChain: [
    { owner: "B", label: "B's item", kind: "card" },
    { owner: "A", label: "A's item", kind: "card" },
    { owner: "A", label: "A's trigger", kind: "trigger" },
  ],

  scenarios: {
    "both-spells": {
      eyebrow: "1V1 · SCENARIO 1",
      title: "Both cards are spells",
      states: [
        {
          caption: "Both picks are played, still pending.",
          items: [
            { owner: "B", label: "Spell", kind: "spell", pending: true },
            { owner: "A", label: "Spell", kind: "spell", pending: true },
          ],
        },
        {
          caption: "B finalizes first: pays Power, makes their choices.",
          items: [
            { owner: "B", label: "Spell", kind: "spell" },
            { owner: "A", label: "Spell", kind: "spell", pending: true },
          ],
        },
        {
          caption: "A finalizes: pays Power, chooses with B's choices known.",
          items: [
            { owner: "B", label: "Spell", kind: "spell" },
            { owner: "A", label: "Spell", kind: "spell" },
          ],
        },
      ],
      punch: "Pretty straightforward, but note who commits first. Resolution then runs top → bottom, so A's spell resolves first.",
    },
    "both-units": {
      eyebrow: "1V1 · SCENARIO 2",
      title: "Both are units or gear (with WYPMs)",
      states: [
        {
          caption: "Both picks are units or gear, still pending.",
          items: [
            { owner: "B", label: "Unit / Gear", kind: "unit", pending: true },
            { owner: "A", label: "Unit / Gear", kind: "unit", pending: true },
          ],
        },
        {
          caption: "B finalizes: pay Power, pick a location. It resolves immediately and enters the board. Its WYPM joins the chain.",
          items: [
            { owner: "A", label: "Unit / Gear", kind: "unit", pending: true },
            { owner: "B", label: "WYPM", kind: "trigger", pending: true },
          ],
        },
        {
          caption: "A's unit enters second. Its WYPM stacks on top.",
          items: [
            { owner: "B", label: "WYPM", kind: "trigger", pending: true },
            { owner: "A", label: "WYPM", kind: "trigger", pending: true },
          ],
        },
        {
          caption: "The WYPMs finalize in turn: B makes choices, then A.",
          items: [
            { owner: "B", label: "WYPM", kind: "trigger" },
            { owner: "A", label: "WYPM", kind: "trigger" },
          ],
        },
      ],
      punch: "Units skip the queue: they enter the board during finalization. Next Player's unit hits the board FIRST.",
    },
    "unit-then-spell": {
      eyebrow: "1V1 · SCENARIO 3",
      title: "B plays a unit, A plays a spell",
      states: [
        {
          caption: "B's unit and A's spell are pending.",
          items: [
            { owner: "B", label: "Unit / Gear", kind: "unit", pending: true },
            { owner: "A", label: "Spell", kind: "spell", pending: true },
          ],
        },
        {
          caption: "B's unit finalizes, resolves immediately and enters the board. Its WYPM pends.",
          items: [
            { owner: "A", label: "Spell", kind: "spell", pending: true },
            { owner: "B", label: "WYPM", kind: "trigger", pending: true },
          ],
        },
        {
          caption: "A's spell finalizes, and it CAN choose B's unit: it is already on the board.",
          tone: "allow",
          items: [
            { owner: "A", label: "Spell", kind: "spell" },
            { owner: "B", label: "WYPM", kind: "trigger", pending: true },
          ],
        },
        {
          caption: "B finalizes the WYPM trigger and makes its choices.",
          items: [
            { owner: "A", label: "Spell", kind: "spell" },
            { owner: "B", label: "WYPM", kind: "trigger" },
          ],
        },
      ],
      punch: "The Turn Player's spell chooses last, so it sees everything, including the fresh unit.",
    },
    "spell-then-unit": {
      eyebrow: "1V1 · SCENARIO 4",
      title: "B plays a spell, A plays a unit",
      states: [
        {
          caption: "B's spell and A's unit are pending.",
          items: [
            { owner: "B", label: "Spell", kind: "spell", pending: true },
            { owner: "A", label: "Unit / Gear", kind: "unit", pending: true },
          ],
        },
        {
          caption: "B's spell finalizes first. A's unit is NOT on the board yet, so it cannot be chosen.",
          tone: "deny",
          items: [
            { owner: "B", label: "Spell", kind: "spell" },
            { owner: "A", label: "Unit / Gear", kind: "unit", pending: true },
          ],
        },
        {
          caption: "A's unit finalizes, resolves immediately and enters the board. Its WYPM pends.",
          items: [
            { owner: "B", label: "Spell", kind: "spell" },
            { owner: "A", label: "WYPM", kind: "trigger", pending: true },
          ],
        },
        {
          caption: "A finalizes the WYPM trigger and makes its choices.",
          items: [
            { owner: "B", label: "Spell", kind: "spell" },
            { owner: "A", label: "WYPM", kind: "trigger" },
          ],
        },
      ],
      punch: "The Next Player's spell can never target what the Turn Player picked.",
      punchTone: "deny",
    },
    "example-lux": {
      eyebrow: "EXAMPLE 1 · LUX INFINITE",
      title: "Progress Day vs Sabotage",
      intro: "A is on Lux. A banishes Progress Day; B banishes Sabotage.",
      cards: ["progress-day", "sabotage"],
      states: [
        {
          caption: "B plays Sabotage, A plays Progress Day, and A's Lux trigger stacks on top.",
          items: [
            { owner: "B", label: "Sabotage", kind: "spell", pending: true },
            { owner: "A", label: "Progress Day", kind: "spell", pending: true },
            { owner: "A", label: "Lux", kind: "trigger", pending: true },
          ],
        },
        {
          caption: "Finalize bottom → top: Sabotage pays 1, Progress Day pays 1, Lux readies.",
          items: [
            { owner: "B", label: "Sabotage", kind: "spell" },
            { owner: "A", label: "Progress Day", kind: "spell" },
            { owner: "A", label: "Lux", kind: "trigger" },
          ],
        },
        {
          caption: "Resolve top → bottom: Lux draws A a card.",
          items: [
            { owner: "B", label: "Sabotage", kind: "spell" },
            { owner: "A", label: "Progress Day", kind: "spell" },
          ],
        },
        {
          caption: "Progress Day draws 4, which triggers Lux AGAIN for one more.",
          items: [
            { owner: "B", label: "Sabotage", kind: "spell" },
            { owner: "A", label: "Lux", kind: "trigger", pending: true },
          ],
        },
        {
          caption: "Sabotage resolves last and, in full glory, sees all six freshly drawn cards.",
          items: [],
        },
      ],
      punch: "The Turn Player's whole draw engine resolves before the enemy's Sabotage ever looks at the hand.",
    },
    "example-salvage": {
      eyebrow: "EXAMPLE 2 · JAYCE AURORA",
      title: "Dazzling Aurora vs Salvage",
      intro: "A banishes Dazzling Aurora. B sees it and answers with Salvage.",
      cards: ["dazzling-aurora", "salvage"],
      states: [
        {
          caption: "Salvage and Aurora join the chain as pending items.",
          items: [
            { owner: "B", label: "Salvage", kind: "spell", pending: true },
            { owner: "A", label: "Aurora", kind: "unit", pending: true },
          ],
        },
        {
          caption: "Salvage finalizes first: B pays 1… and Aurora is not on the board. No legal target. They cry in sadness.",
          tone: "deny",
          items: [
            { owner: "B", label: "Salvage", kind: "spell" },
            { owner: "A", label: "Aurora", kind: "unit", pending: true },
          ],
        },
        {
          caption: "Aurora finalizes: A pays 2. It resolves immediately and enters the board. They cry in joy.",
          items: [{ owner: "B", label: "Salvage", kind: "spell" }],
        },
        {
          caption: "Salvage resolves: kills no gear. Draws 1.",
          items: [],
        },
      ],
      punch: "Play the gear as Turn Player and the answer spell whiffs: it targeted before Aurora existed.",
    },
    "example-prefect": {
      eyebrow: "EXAMPLE 3 · THE PUNISH",
      title: "Dazzling Aurora vs Ravenbloom Prefect",
      intro: "A banishes Aurora again, but this time B reveals Ravenbloom Prefect.",
      cards: ["dazzling-aurora", "ravenbloom-prefect"],
      states: [
        {
          caption: "Prefect and Aurora join the chain as pending items.",
          items: [
            { owner: "B", label: "Prefect", kind: "unit", pending: true },
            { owner: "A", label: "Aurora", kind: "unit", pending: true },
          ],
        },
        {
          caption: "Prefect finalizes first. It resolves immediately and enters the board.",
          items: [{ owner: "A", label: "Aurora", kind: "unit", pending: true }],
        },
        {
          caption: "Aurora finalizes, pays 2, enters the board… and Prefect triggers. B adds it to the chain.",
          items: [{ owner: "B", label: "Prefect trigger", kind: "trigger", pending: true }],
        },
        {
          caption: "The trigger resolves: it banishes itself AND Aurora. A cries about how far behind they are.",
          tone: "deny",
          items: [],
        },
      ],
      punch: "A unit with a WYPM-style punish beats Aurora on the spot. Expect these main-decked if Jayce Aurora stays meta.",
      punchTone: "deny",
    },
    "example-star": {
      eyebrow: "EXAMPLE 4 · MIRROR TARGETS",
      title: "Double Star-Crossed",
      board: ["A controls unit A1", "B controls units B1 and B2"],
      cards: ["star-crossed"],
      states: [
        {
          caption: "A banishes Star-Crossed. B sees it and mirrors.",
          items: [
            { owner: "B", label: "Star-Crossed", kind: "spell", pending: true },
            { owner: "A", label: "Star-Crossed", kind: "spell", pending: true },
          ],
        },
        {
          caption: "B finalizes first: targets A1 and B1.",
          items: [
            { owner: "B", label: "Star-Crossed", kind: "spell" },
            { owner: "A", label: "Star-Crossed", kind: "spell", pending: true },
          ],
        },
        {
          caption: "A finalizes second: targets A1 and B2, knowing exactly what B picked.",
          items: [
            { owner: "B", label: "Star-Crossed", kind: "spell" },
            { owner: "A", label: "Star-Crossed", kind: "spell" },
          ],
        },
        {
          caption: "A's copy resolves first: bounces A1 and B2.",
          items: [{ owner: "B", label: "Star-Crossed", kind: "spell" }],
        },
        {
          caption: "B's copy resolves: only B1 is left to bounce. They cry about the misplay.",
          tone: "deny",
          items: [],
        },
      ],
      punch: "The Next Player commits targets first, and eats the worse half of the trade.",
    },
  },

  strategy: [
    {
      heading: "TURN PLAYER",
      sub: "You played Promising Future",
      rows: [
        { text: "Choosing your card: LEAST control. Everyone after you sees your pick before making theirs.", tone: "deny" },
        { text: "Making spell choices: MOST control. Your spell finalizes last, with full information.", tone: "allow" },
      ],
    },
    {
      heading: "NEXT PLAYER",
      sub: "You answer it",
      rows: [
        { text: "Choosing your card: MOST control. You pick knowing what the Turn Player banished.", tone: "allow" },
        { text: "Making spell choices: LEAST control. You commit first, and pending units aren't legal targets.", tone: "deny" },
      ],
    },
  ],
  strategyNotes: [
    "Aurora off Promising Future risks losing to a main-decked WYPM gear-punish on the spot.",
    "Ekko Recurrent is usually safe, unless a WYPM bounce like Ocean Drake shows up.",
    "As Next Player, a spell with targeting decisions is usually the suboptimal pick.",
  ],
  strategyCards: ["dazzling-aurora", "ekko-recurrent", "ocean-drake"],

  tldr: [
    {
      heading: "TURN PLAYER",
      sub: "Always reveals FIRST",
      rows: [
        "Unit / Gear → LAST object to enter the board",
        "Spell → LAST to make choices, FIRST to resolve",
      ],
    },
    {
      heading: "NEXT PLAYER",
      sub: "Always reveals LAST",
      rows: [
        "Unit / Gear → FIRST object to enter the board",
        "Spell → FIRST to make choices, LAST to resolve",
      ],
    },
  ],
  tldrCallout: "WYPM triggers always land on top of the existing chain during finalization.",

  faqs: [
    { q: "Can I still play Reactions from hand?", a: "Yes: the priority window opens around step 6, as the chain items resolve." },
    { q: "What if I can't pay the Power cost?", a: "The play is undone and your card stays banished. Rare, but it happens." },
    { q: "Enemy played Brynhir BEFORE Promising Future?", a: "Same as above: the card you choose stays banished." },
    { q: "Enemy plays Brynhir FROM Promising Future?", a: "Too late: your card is already a chain item, and it will resolve." },
  ],
  faqFootnote:
    "Invited Promising Future in 2v2? Defy targeting a pending spell? The judge's honest answer: “I have no clue.”",

  nightmareEyebrow: "SUPER TL;DR",
  nightmareTitle: "A JUDGE'S NIGHTMARE",
  nightmareSub: "Promising Future: build the chain, then trust the two directions.",
};
