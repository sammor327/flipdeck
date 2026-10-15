// Build the render props for a beginner deck guide — the object both the
// carousel and the 60-second explainer draw from, so the two can never
// disagree.
//
// Everything factual (costs, rules text, art, curve, price) is looked up from
// the merged catalog. Everything that is a TAKE (what the deck is doing, why a
// card matters, how to play your first game) comes from guides.ts and is
// absent-not-invented when unwritten.
//
// Note what is deliberately NOT here: win rates, share of field, conversion,
// meta trends. This format is for someone deciding whether they'd enjoy
// piloting the deck, not for someone choosing what to bring to a Regional.

import { artFileName, catalogKey, lookup, type CatalogCard } from "./catalog";
import { buildCurve, GROUP_ORDER, groupOf, type BeginnerPiece, type GuideCard } from "./shape";
import type { AuthoredDeck } from "./decklists";
import type { DeckGuide } from "./guides";
import { keywordsIn } from "./keywords";

export * from "./shape";

export interface GuideInputs {
  deck: AuthoredDeck;
  catalog: Map<string, CatalogCard>;
  guide?: DeckGuide;
}

export function buildGuidePiece({ deck, catalog, guide }: GuideInputs): BeginnerPiece {
  const card = (name: string, qty: number): GuideCard => {
    const meta = lookup(catalog, name);
    if (!meta) throw new Error(`"${name}" is not in the catalog — run npx tsx scripts/decks/validate.ts`);
    return {
      card: meta.name,
      qty,
      cardId: meta.cardId,
      type: meta.type,
      energy: meta.energy,
      power: meta.power,
      might: meta.might,
      domains: meta.domains,
      text: meta.text,
      art: artFileName(meta),
      each: meta.price?.market ?? null,
    };
  };

  const main = deck.main.map(([name, qty]) => card(name, qty));
  const sideboard = deck.sideboard.map(([name, qty]) => card(name, qty));
  const legend = card(deck.legend, 1);
  const champion = card(deck.champion, 1);
  const battlefields = deck.battlefields.map((b) => card(b, 1));

  const list = GROUP_ORDER.map((group) => ({
    group,
    cards: main
      .filter((c) => groupOf(c.type) === group)
      .sort((a, b) => (a.energy ?? 99) - (b.energy ?? 99) || a.card.localeCompare(b.card)),
  })).filter((g) => g.cards.length > 0);

  // Key cards default to the costliest lines the deck is built around; an
  // explicit editorial pick always wins, because "expensive" and "important"
  // only overlap most of the time.
  const wanted = guide?.keyCards ?? [...main].sort((a, b) => (b.each ?? 0) * b.qty - (a.each ?? 0) * a.qty).slice(0, 4).map((c) => c.card);
  const keyCards = wanted.map((name) => {
    const found = main.find((c) => catalogKey(c.card) === catalogKey(name)) ?? card(name, 0);
    return { ...found, note: guide?.notes?.[name] ?? null };
  });

  const priceOf = (cards: GuideCard[]) => cards.reduce((t, c) => t + (c.each ?? 0) * c.qty, 0);
  const fixtures = [legend, champion, ...battlefields];
  const lines = [...main, ...sideboard, ...fixtures]
    .filter((c) => c.each != null)
    .map((c) => ({ card: c.card, qty: c.qty, line: (c.each as number) * c.qty }));

  const texts = [...main, ...sideboard, legend, champion, ...battlefields]
    .map((c) => c.text)
    .filter((t): t is string => !!t);

  return {
    slug: deck.slug,
    name: deck.name,
    tagline: guide?.tagline ?? null,
    difficulty: guide?.difficulty ?? null,
    domains: legend.domains,
    legend,
    legendPlain: guide?.legendPlain ?? null,
    champion,
    battlefields,
    runes: deck.runes,
    plan: guide?.plan ?? [],
    curve: buildCurve(main),
    keyCards,
    list,
    sideboard,
    keywords: keywordsIn(texts),
    tips: guide?.tips ?? [],
    price: {
      main: priceOf(main),
      sideboard: priceOf(sideboard),
      fixtures: priceOf(fixtures),
      total: priceOf(main) + priceOf(sideboard) + priceOf(fixtures),
      topCards: [...lines].sort((a, b) => b.line - a.line).slice(0, 5),
      unpriced: [...new Set([...main, ...sideboard, ...fixtures].filter((c) => c.each == null).map((c) => c.card))],
    },
    mainCount: main.reduce((t, c) => t + c.qty, 0),
  };
}
