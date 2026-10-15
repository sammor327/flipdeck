// The glossary slide: which Riftbound keywords a given deck actually uses, and
// what each one means.
//
// The definitions are NOT written from memory. Riftbound prints reminder text
// in parentheses right after a keyword, so for every term the deck contains,
// the reminder is lifted from one of the deck's own cards — the game's own
// words, guaranteed current. `plain` is a one-line human gloss on top of that,
// for the new player who bounces off rules language.
//
// A term with no reminder text anywhere in the deck still renders, on `plain`
// alone. A term with neither is dropped rather than guessed at.

export interface Keyword {
  term: string;
  /** Plain-English gloss written for someone who has never played. */
  plain: string;
}

/**
 * Ordered roughly by how often a new player will meet them. Only terms that
 * appear in a deck's cards reach a slide, so this list can grow freely.
 */
export const KEYWORDS: Keyword[] = [
  { term: "REACTION", plain: "You can play it at any moment, including on your opponent's turn, mid-fight." },
  { term: "ACTION", plain: "Play it on your own turn, or during a showdown (a fight over a battlefield)." },
  { term: "HIDDEN", plain: "Pay a rune now to set it face down, then use it later for free. A trap you set in advance." },
  { term: "ACCELERATE", plain: "Pay a bit extra and the unit arrives ready to act instead of tapped out." },
  { term: "DEATHKNELL", plain: "You get a bonus when this dies, so trading it away is part of the plan." },
  { term: "DEFLECT", plain: "Your opponent has to pay extra just to target it. Hard to remove." },
  { term: "EMPOWER", plain: "Pay the listed cost once to permanently upgrade the unit." },
  { term: "EMPOWERED", plain: "The upgraded mode: this text only works after you've paid the Empower cost." },
  { term: "PREDICT", plain: "Peek at your top card and choose whether to keep it or bury it." },
  { term: "ASSAULT", plain: "Extra Might, but only while attacking." },
  { term: "FLOW", plain: "You can replay it out of your discard pile for a different cost, once." },
  { term: "LEGION", plain: "Cheaper if you've already played a card this turn." },
  { term: "TEMPORARY", plain: "It dies at the start of your next turn. Borrowed power, not permanent." },
  { term: "QUICK-DRAW", plain: "Attaches to one of your units the instant you play it." },
  { term: "EQUIP", plain: "Pay the cost to strap this gear onto a unit you control." },
  { term: "STUN", plain: "The unit can't move and deals no combat damage this turn." },
  { term: "VISION", plain: "A scoring condition: meet it and you score a point." },
  { term: "MIGHTY", plain: "Shorthand for a unit with 5 or more Might." },
  { term: "REPEAT", plain: "Pay the cost again to do the spell's effect a second time." },
  { term: "HUNT", plain: "Gain XP when this unit takes or keeps a battlefield." },
  { term: "LEVEL", plain: "Unlocks once you've banked enough XP." },
  { term: "TANK", plain: "Damage has to go to this unit first, so it shields the rest." },
  { term: "BUFF", plain: "A permanent +1 Might counter. A unit can only carry one." },
  { term: "GANKING", plain: "It can walk from one battlefield to another." },
];

const BY_TERM = new Map(KEYWORDS.map((k) => [k.term, k]));

export interface DeckKeyword extends Keyword {
  /** The game's own reminder text, lifted from a card in this deck. */
  reminder: string | null;
  /** How many cards in the deck use it. */
  cards: number;
}

/**
 * Find the reminder text a card prints for `term`: the first parenthetical
 * that follows the term. Bracketed keywords ("[DEATHKNELL] — …") and bare ones
 * both occur, and some cards put the reminder after an em dash and the effect,
 * so the search runs from the term to the end of the text.
 */
export function reminderFor(term: string, text: string): string | null {
  const at = text.toUpperCase().indexOf(term);
  if (at < 0) return null;
  const after = text.slice(at + term.length);
  const m = after.match(/\(([^)]{12,})\)/);
  if (!m) return null;
  return m[1].trim().replace(/\s+/g, " ");
}

/** Does the card's rules text actually use this keyword? */
function uses(term: string, text: string): boolean {
  // Word-boundary match on the uppercase term, so "ACTION" doesn't fire on
  // "REACTION" and "EMPOWER" doesn't swallow every "EMPOWERED".
  return new RegExp(`(^|[^A-Z])${term}([^A-Z]|$)`).test(text.toUpperCase());
}

/**
 * The keywords a deck contains, most-used first, each with the deck's own
 * reminder text where one is printed.
 */
export function keywordsIn(texts: string[]): DeckKeyword[] {
  const out: DeckKeyword[] = [];
  for (const { term, plain } of KEYWORDS) {
    const hits = texts.filter((t) => uses(term, t));
    if (hits.length === 0) continue;
    const reminder = hits.map((t) => reminderFor(term, t)).find((r): r is string => !!r) ?? null;
    out.push({ term, plain, reminder, cards: hits.length });
  }
  // EMPOWERED only means anything alongside EMPOWER; showing both as separate
  // entries wastes a line on a slide that is already dense.
  const hasEmpower = out.some((k) => k.term === "EMPOWER");
  return out
    .filter((k) => !(k.term === "EMPOWERED" && hasEmpower))
    .sort((a, b) => b.cards - a.cards || KEYWORDS.findIndex((k) => k.term === a.term) - KEYWORDS.findIndex((k) => k.term === b.term));
}

export function keywordByTerm(term: string): Keyword | undefined {
  return BY_TERM.get(term);
}
