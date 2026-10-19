// Cards the merged catalog cannot see yet, transcribed from the printed card.
//
// Rift Registry lists Radiance ids but serves no data for some of them, and
// tcgcsv's RAD group (24819) is still missing 23 of the 167 cards as of
// 2026-10-11. A First 40 that runs one of those cards fails validation with no
// way to fix it from the sources, so the gap is filled here, from the press-kit
// card images already vendored under public/deck-cards. Each entry is merged
// into loadCatalog() ONLY when neither source knows the name, and tcgcsv's
// price is still attached when the card finally appears there. Delete an entry
// once both sources carry the card.
import type { CatalogCard } from "./catalog";

const art = (id: string) => `https://art.riftregistry.com/full/${id}.webp`;

export const CATALOG_SUPPLEMENT: CatalogCard[] = [
  {
    name: "Seraphine, Inspiring",
    cardId: "RAD-065",
    type: "Champion Unit",
    energy: 4,
    might: 3,
    power: 1,
    domains: ["Mind"],
    text: "Disarm 2 (When I attack, give an enemy unit here -2 Might this turn.) Once each turn, when you exhaust three or more friendly units at the same time, you may draw 1.",
    artUrl: art("RAD-065"),
    price: null,
  },
  {
    name: "Raucous Anthem",
    cardId: "RAD-134",
    type: "Spell",
    energy: 7,
    might: null,
    power: 1,
    domains: ["Order"],
    text: "Ready your units and give them +3 Might this turn.",
    artUrl: art("RAD-134"),
    price: null,
  },
  {
    name: "Spirit of the Forge",
    cardId: "RAD-066",
    type: "Unit",
    energy: 6,
    might: 4,
    power: 1,
    domains: ["Mind"],
    text: "You may return a friendly gear to its owner's hand as an additional cost to play me. When you play me, if you paid the additional cost, ready me and give me +Might this turn equal to the Energy cost of the gear you returned.",
    artUrl: art("RAD-066"),
    price: null,
  },
  {
    name: "Burn Away",
    cardId: "RAD-124",
    type: "Spell",
    energy: 3,
    might: null,
    power: 1,
    domains: ["Order"],
    text: "Banish a unit with 3 Might or less or a gear. Burn 2 (Put the top 2 cards of your Main Deck into your trash.)",
    artUrl: art("RAD-124"),
    price: null,
  },
  {
    name: "Forbidden Technique",
    cardId: "RAD-010",
    type: "Spell",
    energy: 2,
    might: null,
    power: null,
    domains: ["Fury"],
    text: "Ready a unit. When you play a card with Energy cost 7 or more, you may play this from your trash for 1 and 2 Fury. Banish this.",
    artUrl: art("RAD-010"),
    price: null,
  },
];

/**
 * A card BOTH sources know, but whose rules text they both carry wrong. The
 * supplement above can't help: it only fills names neither source has.
 *
 * The two cases so far are the same failure, a card listed with another card's
 * text. TCGplayer's own listing has them, tcgcsv mirrors it, and Rift Registry's
 * cards.json was ingested from tcgcsv, so the error reaches every consumer and
 * can't be fixed in any one of them. `text` is read off Riot's published card
 * data (playriftbound.com/en-us/card-gallery) and the printed card.
 *
 * Self-retiring: a fix applies only while the merged text is still the known
 * `wrong` string. Once a source is corrected the fix goes quiet and the source
 * wins; if a source changes to some third text, loadCatalog() warns and keeps
 * the source. Delete an entry once both sources carry the right text.
 */
export interface CatalogTextFix {
  cardId: string;
  name: string;
  /** The text the sources carry today, exactly as the merged catalog holds it. */
  wrong: string;
  /** The printed rules text. */
  text: string;
  /** The card whose text the wrong string actually belongs to. */
  stolenFrom: string;
}

export const CATALOG_TEXT_FIXES: CatalogTextFix[] = [
  {
    cardId: "UNL-112",
    name: "Irresistible Faefolk",
    wrong: "Choose two units. They deal damage equal to their Mights to each other.",
    text: "When I move to a battlefield, you may move an enemy unit to that battlefield.",
    stolenFrom: "Clash of Giants (UNL-110)",
  },
  {
    cardId: "OGN-093",
    name: "Smoke Screen",
    wrong: "Exhaust: Give a unit -1 Might this turn, to a minimum of 1 Might.",
    text: "[REACTION] (Play any time, even before spells and abilities resolve.) Give a unit -4 Might this turn, to a minimum of 1 Might.",
    stolenFrom: "Orb of Regret (OGN-090)",
  },
];
