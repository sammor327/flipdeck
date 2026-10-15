// Assemble a Judge's Corner carousel piece: the authored rulings, plus
// everything the card catalog knows about every card they name.
//
// Every card named anywhere in the copy is resolved against the catalog and
// throws if it misses, so a typo in a ruling becomes a build error rather than
// a card with no art on a slide. That matters more here than it does for a
// decklist: a rules explainer that shows the wrong card is worse than one that
// shows no card.

import { artFileName, lookup, type CatalogCard } from "./catalog";
import type { JudgeContent } from "./judge";
import type { JudgeCard, JudgePiece } from "./judge-shape";

export interface JudgeInputs {
  content: JudgeContent;
  catalog: Map<string, CatalogCard>;
}

export function buildJudge({ content, catalog }: JudgeInputs): JudgePiece {
  const card = (name: string): JudgeCard => {
    const meta = lookup(catalog, name);
    if (!meta) {
      throw new Error(
        `"${name}" (${content.slug}) is not in the catalog — check the printed name before it reaches a slide`
      );
    }
    return {
      // The catalog's own name, never the authored spelling: the slide should
      // print what is on the card.
      card: meta.name,
      qty: 1,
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

  return {
    slug: content.slug,
    series: content.series,
    title: content.title,
    scope: content.scope,
    hook: content.hook,
    guest: content.guest,
    cover: content.cover,
    board: content.board,
    rulings: content.rulings.map((r) => ({
      id: r.id,
      question: r.question,
      verdict: r.verdict,
      body: r.body,
      ...(r.source ? { source: r.source } : null),
      cards: r.cards.map(card),
    })),
    roundup: {
      eyebrow: content.roundup.eyebrow,
      title: content.roundup.title,
      notes: content.roundup.notes.map((n) => ({
        card: card(n.card),
        verdict: n.verdict,
        body: n.body,
      })),
    },
    outro: content.outro,
  };
}

/** Every card a piece shows art for. */
export function judgeArtCards(piece: JudgePiece): { file: string; name: string }[] {
  const cards = [...piece.rulings.flatMap((r) => r.cards), ...piece.roundup.notes.map((n) => n.card)];
  return cards
    .filter((c): c is JudgeCard & { art: string } => !!c.art)
    .map((c) => ({ file: c.art, name: c.card }));
}
