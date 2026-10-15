// The written half of a beginner deck guide, keyed by deck slug.
//
// Everything here is a claim a person makes, so it lives apart from the data:
// the plan, the plain-English reading of the legend, why each key card matters,
// and what to do in your first game. Every claim is checkable against the
// card's own rules text (see `npx tsx scripts/decks/dump.tmp.ts <slug>` style
// dumps, or the text carried on each GuideCard).
//
// A deck with no entry still renders — it drops these beats rather than
// generating an argument from a price list.

export interface DeckGuide {
  /** One line: what kind of deck is this? */
  tagline: string;
  /** Honest expectation-setting for a new player. */
  difficulty: "Easy" | "Medium" | "Tricky";
  /** The legend's printed ability, said the way you'd say it to a friend. */
  legendPlain: string;
  /** How the deck wins, in order. Three steps; four at the most. */
  plan: string[];
  /** The four cards the guide shows art for. */
  keyCards: string[];
  /** Card name → why a new player should care about it. */
  notes: Record<string, string>;
  /** What to actually do the first time you sit down with it. */
  tips: string[];
}

export const GUIDES: Record<string, DeckGuide> = {
  diana: {
    tagline: "Cheap spells, constant card draw, and fights that go your way.",
    difficulty: "Tricky",
    legendPlain:
      "Diana taps to make one Energy that only works during a showdown, which is a fight over a battlefield. So you can look tapped out, then suddenly cast a trick mid-combat.",
    plan: [
      "Play cheap units and keep 1–2 Energy open. Almost every spell here can be cast on your opponent's turn.",
      "Win the fight, not the turn. Stupefy, Gust and Star-Crossed shrink or bounce whatever they committed once they've already committed it.",
      "Cash in. Swain scores you a point for playing a unit, a gear and a spell in one turn, which this deck does anyway.",
    ],
    keyCards: ["Moonfall", "Stacked Deck", "Tideturner", "Swain, Visionary"],
    notes: {
      Moonfall:
        "Your signature spell. Drags an enemy unit to a battlefield you're already on, then gives every enemy there -2 Might. It sets up the fight and wins it in one card.",
      "Stacked Deck":
        "One Energy: look at three cards, keep the best one. Cheap card selection is why this deck always seems to have the answer.",
      Tideturner:
        "Set it face down for one rune, then flip it up later to swap two of your units' positions for free. Your opponent attacks an empty space.",
      "Swain, Visionary":
        "A 6-Might body that scores you a point outright when it takes a battlefield, as long as you played a unit, a gear and a spell that turn.",
    },
    tips: [
      "Resist casting on your own turn. Held-up spells are the whole deck, and an unspent Energy is not a wasted one.",
      "Ravenbloom Student gets +1 Might every time you cast a spell that turn. A 2-drop routinely fights like a 4-drop.",
      "Keep one bounce spell for their biggest unit. Gust only catches 3 Might or less, so Star-Crossed is your answer to the real threats.",
    ],
  },

  draven: {
    tagline: "Attack, win the fight, draw a card, do it again.",
    difficulty: "Easy",
    legendPlain:
      "Every combat you win, you draw a card. Winning a combat just means only your units are left standing, so trading up and attacking well literally refills your hand.",
    plan: [
      "Curve out. Cheap Fury units on turns one and two, and start contesting battlefields immediately.",
      "Pick fights you win. Cleave and Perfect Execution give +3 Might while attacking, enough to turn a losing swing into a card.",
      "Snowball. Every won combat draws, Kai'Sa draws again when she takes a battlefield, and Darius readies himself to fight twice.",
    ],
    keyCards: ["Spinning Axe", "Kai'Sa, Survivor", "Darius, Trifarian", "Rek'Sai, Breacher"],
    notes: {
      "Spinning Axe":
        "Your signature gear. It attaches the moment you play it, at reaction speed, so you can bolt +Might onto a unit mid-fight. Careful: it dies if it ever comes unattached.",
      "Kai'Sa, Survivor":
        "Draws you a card every time she takes a battlefield, and can pay extra to arrive ready and fight the turn she lands. Also the most expensive card in the deck by a distance.",
      "Darius, Trifarian":
        "Play a second card in the turn and Darius gets +2 Might and readies, meaning he can fight, then fight again.",
      "Rek'Sai, Breacher":
        "Gives your units that arrive from anywhere but your hand the ability to enter ready. She turns Ferrous Forerunner's death tokens into immediate attackers.",
    },
    tips: [
      "Don't hoard. This deck wants cards on the board; the legend refills your hand for you when the attacks go well.",
      "Count Might before you swing. You only draw if you WIN the combat, and an even trade gives you nothing.",
      "Noxus Hopeful costs 2 less once you've played another card this turn, so lead with your cheap spell and it becomes a 2-cost 4 Might.",
    ],
  },

  nasus: {
    tagline: "Survive the early game, then land things your opponent can't answer.",
    difficulty: "Medium",
    legendPlain:
      "Whenever you play something costing 7 or more, Nasus taps to ready two of your runes, handing back most of what you just spent. Your huge cards cost far less than they look.",
    plan: [
      "Block and draw. Steel Paws and Scuttle Crab cost almost nothing and still hold battlefields, because 0-Might units can hold.",
      "Say no. Defy and Crumbling Sands counter their key spell; Stupefy and Discipline swing a fight and replace themselves.",
      "Land a giant. Astral Heron, Thousand-Tailed Watcher, Tasty Faefolk, then Nasus himself, and the legend refunds you two runes each time.",
    ],
    keyCards: ["Astral Heron", "Thousand-Tailed Watcher", "Steel Paws", "Nasus, Ascended"],
    notes: {
      "Astral Heron":
        "Once it's standing on a battlefield, your first card each turn costs 2 runes less. It is the card that makes the rest of the deck affordable.",
      "Thousand-Tailed Watcher":
        "Arrives and gives every enemy unit -3 Might for the turn. That is usually a one-sided board wipe in a fight you chose.",
      "Steel Paws":
        "A 1-cost 0-Might wall that opponents must pay extra to target. Pay 7 later and it becomes a 7 Might monster, an early blocker that turns into a finisher.",
      "Nasus, Ascended":
        "Eight Energy, 8 Might, extremely hard to target, and once Empowered he scores you a point every time he takes a battlefield.",
    },
    tips: [
      "Play your 7-drops while Nasus is untapped, or you lose the two-rune refund that pays for them.",
      "0 Might does not mean useless. Scuttle Crab and Steel Paws still conquer and hold battlefields, and Crab draws you a card on the way in.",
      "Hold Defy up whenever you can afford it. Countering the spell that would kill your big unit is worth more than one extra card.",
    ],
  },

  lux: {
    tagline: "Ramp your Energy, then cast spells nobody can play around.",
    difficulty: "Easy",
    legendPlain:
      "Every time you cast a spell costing 5 or more, you draw a card. Lux is built to make expensive spells routine, so she just keeps drawing.",
    plan: [
      "Build Energy first. Seal of Insight costs nothing and taps for Energy; Lux Crownguard taps for 2 more, but only for spells.",
      "Stay alive and dig. Stupefy, Sacrifice and Shadow's Call all draw while you set up, and Applied Researchers can make your spells cheaper.",
      "Fire the big one. Progress Day draws four, The Ruination kills every unit on the board, and Time Warp simply gives you another turn.",
    ],
    keyCards: ["Time Warp", "The Ruination", "Seal of Insight", "Progress Day"],
    notes: {
      "Time Warp":
        "Ten Energy for an extra turn. This is the card the whole deck is built to reach, and casting it draws you a card off Lux as well.",
      "The Ruination":
        "Kills all units. Every one, including yours, which is fine, because this deck would rather cast spells than commit bodies.",
      "Seal of Insight":
        "Costs zero and taps for Energy at reaction speed. Cheap ramp is what turns a 10-cost spell from a dream into a plan.",
      "Progress Day":
        "Six Energy, draw four. It also triggers Lux, so it's really draw five, the refuel that gets you to the finishers.",
    },
    tips: [
      "Play your gear early even when it feels like nothing is happening. Seal of Insight and Forge of the Future are what let the late game exist.",
      "Ashe banishes a card out of their hand until they hold a battlefield, so use her on the answer you're most afraid of.",
      "You don't need to block everything. Losing a battlefield or two is fine if it means you untap into The Ruination.",
    ],
  },
};

export function guideFor(slug: string): DeckGuide | undefined {
  return GUIDES[slug];
}
