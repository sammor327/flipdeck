// Did-you-mean for card names the catalog doesn't know. The web tool blocks
// Generate on an unresolved name (same "never ship a wrong card" rule as
// decks:build), so every block needs a way out — the top few nearest names,
// ranked by edit distance over the same normalised key the catalog matches on.

import { catalogKey, type CatalogCard } from "./catalog";

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const prev = new Array(b.length + 1).fill(0).map((_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? diag : diag + 1;
      diag = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, cost);
    }
  }
  return prev[b.length];
}

/**
 * Closest catalog names to a miss, best first. Substring hits (the user typed
 * "Diana Scorn" or just "Tideturner" with a typo'd suffix) rank ahead of pure
 * edit-distance neighbours; anything further than a third of the query away
 * is noise, not a suggestion.
 */
export function suggest(catalog: Map<string, CatalogCard>, name: string, count = 3): string[] {
  const q = catalogKey(name);
  if (!q) return [];
  const maxDistance = Math.max(3, Math.floor(q.length / 3));

  const scored: { name: string; score: number }[] = [];
  for (const [key, card] of catalog) {
    const contains = key.includes(q) || q.includes(key);
    const distance = levenshtein(q, key);
    if (!contains && distance > maxDistance) continue;
    scored.push({ name: card.name, score: contains ? Math.min(distance, 1) : distance });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.name.length - b.name.length)
    .slice(0, count)
    .map((s) => s.name);
}
