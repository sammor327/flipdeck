// The Riftbound Cube, as data.
//
// Everything here is transcribed from the three source sheets (Card List,
// Breakdown, Change Log) rather than restated from the script, so a graphic can
// never drift from the box it describes. The arithmetic the script leans on —
// pack sizes, pod plans, the excess — is *derived* in timeline.ts from these
// numbers and checked against the sheet's own Draft Outcomes block in
// timeline.test.ts.
//
// Post-Vendetta state throughout: the Card List is the base build and the
// Change Log is the patch on top, so LEGEND_PAIRS below already has Ambessa in
// Poppy's slot, Nasus in Lillia's, and so on.

export type Domain = "Fury" | "Calm" | "Mind" | "Body" | "Chaos" | "Order";

/** Card List column order — kept so a graphic reads left-to-right like the sheet. */
export const DOMAINS: Domain[] = ["Fury", "Calm", "Mind", "Body", "Chaos", "Order"];

/**
 * Riftbound's own domain colours, pulled toward the dark plate. Mind sits at a
 * deeper blue and Calm at a cooler green than the cards themselves, because the
 * TES gradient already owns #11b6fb → #1bef19 and two near-identical blues in
 * one frame reads as a rendering fault rather than a distinction.
 */
export const DOMAIN_COLORS: Record<Domain, string> = {
  Fury: "#f0463c",
  Calm: "#35c46a",
  Mind: "#3d8bfd",
  Body: "#f59331",
  Chaos: "#b06cff",
  Order: "#f2c53d",
};

/** Cards per domain in the box — flat across all six, which is the point. */
export const PER_DOMAIN = 55;

/** The non-domain sections. Legend and battlefield counts are *slots*. */
export const SECTIONS = {
  signature: 30,
  legend: 30,
  battlefield: 60,
} as const;

/** Runes are a shared pool, not drafted: 24 of each of the six types. */
export const RUNES_PER_TYPE = 24;

// ── Themes ──────────────────────────────────────────────────────────────────

export type Theme =
  | "Buffs"
  | "Token"
  | "Gear"
  | "XP"
  | "Ramp"
  | "Hidden"
  | "Conquer"
  | "Move"
  | "Stun"
  | "Spells"
  | "Empowered"
  | "Deathknell";

/** Breakdown sheet reading order — roughly most-supported to least. */
export const THEMES: Theme[] = [
  "Buffs",
  "Token",
  "Gear",
  "XP",
  "Ramp",
  "Hidden",
  "Conquer",
  "Move",
  "Stun",
  "Spells",
  "Empowered",
  "Deathknell",
];

/**
 * Six themes per domain, straight off the Breakdown sheet. The reverse index
 * (which domains carry a theme) is derived from this in timeline.ts rather than
 * transcribed twice — the sheet keeps both and they must agree.
 */
export const DOMAIN_THEMES: Record<Domain, Theme[]> = {
  Body: ["Buffs", "XP", "Ramp", "Conquer", "Spells", "Empowered"],
  Mind: ["Token", "Gear", "Hidden", "Spells", "Empowered", "Deathknell"],
  Fury: ["Ramp", "Hidden", "Conquer", "Move", "Spells", "Deathknell"],
  Calm: ["Buffs", "Gear", "XP", "Ramp", "Move", "Stun"],
  Order: ["Buffs", "Token", "Gear", "Stun", "Empowered", "Deathknell"],
  Chaos: ["Token", "XP", "Hidden", "Move", "Stun", "Empowered"],
};

// ── Legends ─────────────────────────────────────────────────────────────────

export interface LegendPair {
  domains: [Domain, Domain];
  /** Two legends per pairing. `null` is an open slot — the sheet's "???". */
  legends: [string | null, string | null];
  /** Slots filled by the 7/17 Vendetta update, for the change-log highlight. */
  added?: string[];
}

/**
 * All fifteen two-domain combinations, two slots each — thirty legend slots.
 * Vendetta filled three previously-empty ones (Jayce, Akali, Kennen) and swapped
 * five others; the swaps are already applied here, so twenty-seven slots are
 * named and three remain open.
 */
export const LEGEND_PAIRS: LegendPair[] = [
  { domains: ["Body", "Mind"], legends: ["Jayce, Defender of Tomorrow", null], added: ["Jayce, Defender of Tomorrow"] },
  { domains: ["Body", "Order"], legends: ["Sett, The Boss", "Ambessa, Matriarch of War"], added: ["Ambessa, Matriarch of War"] },
  { domains: ["Body", "Fury"], legends: ["Renekton, Butcher of the Sands", "Rengar, Pridestalker"], added: ["Renekton, Butcher of the Sands"] },
  { domains: ["Body", "Calm"], legends: ["Lee Sin, Blind Monk", "Master Yi, Wuju Master"] },
  { domains: ["Body", "Chaos"], legends: ["Sivir, Battle Mistress", "Kha'Zix, Voidreaver"] },

  { domains: ["Fury", "Calm"], legends: ["Akali, Rogue Assassin", null], added: ["Akali, Rogue Assassin"] },
  { domains: ["Mind", "Order"], legends: ["LeBlanc, Deceiver", "Viktor, Herald of the Arcane"] },
  { domains: ["Mind", "Fury"], legends: ["Kai'Sa, Daughter of the Void", "Jhin, Virtuoso"] },
  { domains: ["Mind", "Calm"], legends: ["Ornn, Fire Below the Mountain", "Nasus, Curator of the Sands"], added: ["Nasus, Curator of the Sands"] },
  { domains: ["Fury", "Order"], legends: ["Vi, Piltover Enforcer", "Rek'Sai, Void Burrower"] },

  { domains: ["Order", "Chaos"], legends: ["Kennen, Heart of the Tempest", null], added: ["Kennen, Heart of the Tempest"] },
  { domains: ["Fury", "Chaos"], legends: ["Annie, Dark Child", "Pyke, Bloodharbor Ripper"] },
  { domains: ["Calm", "Order"], legends: ["Azir, Emperor of the Sands", "Leona, Radiant Dawn"] },
  { domains: ["Calm", "Chaos"], legends: ["Irelia, Blade Dancer", "Yasuo, Unforgiven"], added: ["Yasuo, Unforgiven"] },
  { domains: ["Chaos", "Mind"], legends: ["Teemo, Swift Scout", "Mel, Soul's Reflection"], added: ["Mel, Soul's Reflection"] },
];

// ── Deck construction ───────────────────────────────────────────────────────

export const DECK = {
  /** What the cube is built to feed. Official draft minimum is 20. */
  main: 25,
  officialMin: 20,
  runes: 12,
  battlefields: 3,
} as const;

// ── Change log ──────────────────────────────────────────────────────────────

export interface CubeUpdate {
  label: string;
  date: string;
  /** Broken out because the shape of an update is the story, not the total. */
  legends: number;
  battlefields: number;
  cards: number;
  note: string;
}

export const UPDATES: CubeUpdate[] = [
  {
    label: "Unleashed mid-set",
    date: "5/22",
    legends: 1,
    battlefields: 0,
    cards: 7,
    note: "Every card that came in supports Hidden. Fixing one problem, not restocking the box.",
  },
  {
    label: "Vendetta launch",
    date: "7/17",
    legends: 8,
    battlefields: 10,
    cards: 76,
    note: "About a fifth of the box, plus ten new battlefields.",
  },
];

/** Change-log notes quoted verbatim — the reasoning is the teachable part. */
export const CHANGE_NOTES: { out: string; in: string; note: string }[] = [
  {
    out: "Lillia, Bashful Bloom",
    in: "Nasus, Curator of the Sands",
    note: "Nasus is likely not the long term solution, but Lillia has proven a little too narrow for now. Hopefully she can return with more support.",
  },
  {
    out: "Vex, Gloomist",
    in: "Yasuo, Unforgiven",
    note: "Vex has not impressed, and while Yasuo lacks some power, there is a decent amount of move support in Vendetta.",
  },
];
