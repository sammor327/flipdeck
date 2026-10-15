// Assemble a First 40 carousel piece: the decklist, the script-derived copy,
// and everything the card catalog knows (rules text, costs, art, prices).
//
// Every card named anywhere — the 40, the three battlefields, the card groups
// in the copy, the maybeboard — is resolved against the catalog and throws if
// it misses, so a typo in the copy becomes a build error rather than a card
// with no art on a slide.

import { artFileName, catalogKey, lookup, type CatalogCard } from "./catalog";
import type { AuthoredDeck } from "./decklists";
import type { First40Content } from "./first40";
import type { F40Card, F40Group, First40Piece } from "./first40-shape";
import { GROUP_ORDER, groupOf } from "./shape";

export interface First40Inputs {
  deck: AuthoredDeck;
  content: First40Content;
  catalog: Map<string, CatalogCard>;
}

export function buildFirst40({ deck, content, catalog }: First40Inputs): First40Piece {
  const card = (name: string, qty: number, extra: Partial<F40Card> = {}): F40Card => {
    const meta = lookup(catalog, name);
    if (!meta) {
      throw new Error(`"${name}" (${deck.slug}) is not in the catalog — run npx tsx scripts/decks/validate.ts`);
    }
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
      ...extra,
    };
  };

  const main = deck.main.map(([name, qty]) => card(name, qty));
  const legend = card(deck.legend, 1);
  const champion = card(deck.champion, 1);
  // Ordered by the SCRIPT (blind → going second → going first), not by the
  // decklist, because the roles only read in that order. Cross-checked against
  // the decklist so a battlefield in one and not the other is a build error.
  const inDeck = new Set(deck.battlefields.map(catalogKey));
  const inContent = new Set(content.battlefields.map((b) => catalogKey(b.card)));
  for (const name of deck.battlefields) {
    if (!inContent.has(catalogKey(name))) {
      throw new Error(`${deck.slug}: battlefield "${name}" is in the decklist but has no copy in first40.ts`);
    }
  }
  for (const b of content.battlefields) {
    if (!inDeck.has(catalogKey(b.card))) {
      throw new Error(`${deck.slug}: battlefield "${b.card}" is written up but isn't in the decklist`);
    }
  }
  const battlefields = content.battlefields.map((b) => card(b.card, 1, { role: b.role, note: b.body }));

  // Quantities on a card shown inside a copy group come from the main deck
  // where it lives there — the champion and battlefields don't, so they fall
  // back to 1 rather than reporting a made-up count.
  const qtyOf = (name: string): number =>
    main.find((c) => catalogKey(c.card) === catalogKey(name))?.qty ?? 1;

  const toGroup = (g: { title: string; body: string; cards: string[] }): F40Group => ({
    title: g.title,
    body: g.body,
    cards: g.cards.map((name) => card(name, qtyOf(name))),
  });

  const list = GROUP_ORDER.map((group) => ({
    group,
    cards: main
      .filter((c) => groupOf(c.type) === group)
      .sort((a, b) => (a.energy ?? 99) - (b.energy ?? 99) || a.card.localeCompare(b.card)),
  })).filter((g) => g.cards.length > 0);

  const priceOf = (cards: F40Card[]) => cards.reduce((t, c) => t + (c.each ?? 0) * c.qty, 0);
  const fixtures = [legend, champion, ...battlefields];
  const lines = [...main, ...fixtures]
    .filter((c) => c.each != null)
    .map((c) => ({ card: c.card, qty: c.qty, line: (c.each as number) * c.qty }));

  return {
    slug: deck.slug,
    cover: content.cover,
    identity: content.identity,
    name: deck.name,
    epithet: content.epithet,
    legend,
    champion,
    domains: legend.domains,
    hook: content.hook,
    hookNeedsApproval: content.hookNeedsApproval ?? false,
    strengths: content.strengths,
    weaknesses: content.weaknesses,
    battlefields,
    core: content.core.map(toGroup),
    deck: content.deck.map(toGroup),
    maybeboard: content.maybeboard.map((m) => card(m.card, 0, { note: m.body })),
    question: content.question,
    runes: deck.runes,
    list,
    mainCount: main.reduce((t, c) => t + c.qty, 0),
    price: {
      main: priceOf(main),
      fixtures: priceOf(fixtures),
      total: priceOf(main) + priceOf(fixtures),
      topCards: [...lines].sort((a, b) => b.line - a.line).slice(0, 5),
      unpriced: [...new Set([...main, ...fixtures].filter((c) => c.each == null).map((c) => c.card))],
    },
  };
}
