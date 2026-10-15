// Decklists transcribed from the owner's own deck plates — the input for the
// beginner guides, as opposed to the tournament aggregate in archetypes.ts.
//
// Card NAMES are the only identity here: everything else (type, energy, might,
// domain, rules text, art) is looked up in the Rift Registry catalog at build
// time, and `npm run decks:build` fails loudly on any name that doesn't
// resolve. So a transcription slip becomes a build error, never a wrong card
// on a slide.

export interface AuthoredDeck {
  slug: string;
  /** What the piece calls the deck — the legend's given name. */
  name: string;
  /** Exact legend card name. */
  legend: string;
  /** Exact champion-unit card name. */
  champion: string;
  /** Battlefield card names. Empty when the plate didn't specify them. */
  battlefields: string[];
  /** Rune pool as printed on the plate, e.g. [["Chaos", 7], ["Mind", 5]]. */
  runes: [string, number][];
  main: [string, number][];
  sideboard: [string, number][];
}

export const DECKLISTS: AuthoredDeck[] = [
  {
    slug: "diana",
    name: "Diana",
    legend: "Diana, Scorn of the Moon",
    champion: "Diana, Lunari",
    battlefields: ["Rockfall Path", "Veiled Temple", "Abandoned Hall"],
    runes: [
      ["Chaos", 7],
      ["Mind", 5],
    ],
    main: [
      ["Stupefy", 3],
      ["Ravenbloom Student", 3],
      ["Ride the Wind", 3],
      ["Stacked Deck", 3],
      ["Tideturner", 3],
      ["Hwei, Brooding Painter", 3],
      ["Moonfall", 3],
      ["Patched Porobot", 3],
      ["Temporal Breach", 3],
      ["Swain, Visionary", 3],
      ["Gust", 2],
      ["Morbid Return", 2],
      ["Fizz, Trickster", 2],
      ["Star-Crossed", 2],
      ["Eclipse", 1],
    ],
    sideboard: [
      // The plate's first sideboard card (2 copies) could not be read off the
      // image and matches nothing in the catalog — left out rather than
      // guessed. Add it here once confirmed.
      ["Abandon", 2],
      ["Kha'Zix, Mutating Horror", 2],
      ["Ravenbloom Prefect", 2],
      ["Decree of Insight", 1],
      ["Vex, Apathetic", 1],
    ],
  },

  {
    slug: "draven",
    name: "Draven",
    legend: "Draven, Glorious Executioner",
    champion: "Draven, Showboat",
    // The plate's battlefield rows were left blank (only a placeholder label),
    // so the guide says so rather than inventing three.
    battlefields: [],
    runes: [
      ["Fury", 6],
      ["Chaos", 6],
    ],
    main: [
      ["Brittle Steel", 1],
      ["Cleave", 1],
      ["Falling Star", 2],
      ["Gust", 2],
      ["Perfect Execution", 1],
      ["Rebuke", 2],
      ["Stacked Deck", 3],
      ["Switcheroo", 1],
      ["Darius, Trifarian", 3],
      ["Ferrous Forerunner", 2],
      ["Kai'Sa, Survivor", 3],
      ["Noxus Hopeful", 3],
      ["Overzealous Fan", 3],
      ["Pouty Poro", 2],
      ["Rek'Sai, Breacher", 2],
      ["Tideturner", 3],
      ["Vex, Apathetic", 2],
      ["Spinning Axe", 3],
    ],
    sideboard: [
      ["Brittle Steel", 1],
      ["Brynhir Thundersong", 2],
      ["Hard Bargain", 2],
      ["Ocean Drake", 1],
      ["Ravenbloom Prefect", 3],
      ["Rebuke", 1],
    ],
  },

  {
    slug: "nasus",
    name: "Nasus",
    legend: "Nasus, Curator of the Sands",
    champion: "Nasus, Ascended",
    battlefields: ["Sunken Temple", "The Papertree", "Altar of Blood"],
    runes: [
      ["Calm", 6],
      ["Mind", 6],
    ],
    main: [
      ["Defy", 3],
      ["Find Your Center", 3],
      ["Discipline", 3],
      ["Stupefy", 3],
      ["Scuttle Crab", 3],
      ["Steel Paws", 3],
      ["Clockwork Keeper", 2],
      ["Tasty Faefolk", 2],
      ["Zhonya's Hourglass", 2],
      ["Retreat", 2],
      ["Thousand-Tailed Watcher", 2],
      ["Emperor's Divide", 2],
      ["Premonition", 2],
      ["Astral Heron", 2],
      ["Charm", 1],
      ["Disarming Rake", 1],
      ["Bellows Breath", 1],
      ["Crumbling Sands", 1],
    ],
    sideboard: [
      ["Disarming Rake", 3],
      ["Helm of Suppression", 2],
      ["Charm", 1],
      ["Zhonya's Hourglass", 1],
      ["Not So Fast", 1],
      ["Bellows Breath", 1],
      ["Decree of Insight", 1],
      ["Siphoning Strike", 1],
    ],
  },

  {
    slug: "lux",
    name: "Lux",
    legend: "Lux, Lady of Luminosity",
    champion: "Lux, Crownguard",
    battlefields: ["Forgotten Monument", "Sigil of the Storm", "The Papertree"],
    runes: [
      ["Mind", 7],
      ["Order", 5],
    ],
    main: [
      ["Applied Researchers", 3],
      ["Ashe, Focused", 1],
      ["Dredge Up", 3],
      ["Ekko, Recurrent", 3],
      ["Forge of the Future", 3],
      ["Progress Day", 3],
      ["Promising Future", 3],
      ["Retreat", 1],
      ["Sacrifice", 3],
      ["Seal of Insight", 3],
      ["Shadow's Call", 3],
      ["Soaring Scout", 3],
      ["Stupefy", 3],
      ["The Ruination", 1],
      ["Time Warp", 3],
    ],
    sideboard: [
      ["Fiora, Peerless", 1],
      ["Rally the Troops", 2],
      ["Renata Glasc, Chem-Baroness", 1],
      ["Salvage", 3],
      ["Sprite Burst", 1],
      ["Wages of Pain", 3],
    ],
  },
];

export function decklistBySlug(slug: string): AuthoredDeck | undefined {
  return DECKLISTS.find((d) => d.slug === slug);
}
