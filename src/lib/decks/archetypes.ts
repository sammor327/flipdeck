// Turn a pile of tournament decklists into a ranked slate of "what should we
// make content about this week".
//
// The unit is the ARCHETYPE, keyed by legend: in Riftbound the legend fixes a
// deck's domains and most of its plan, and it is how players already name their
// decks ("Diana", "Aurora Jax"), so it is the identity a viewer searches for.
//
// Everything here is pure — no fs, no fetch — so the scoring is unit-tested
// rather than eyeballed off a rendered slide.

import type { DeckRow, EventData, ResultRow } from "./registry";

/** How deep a finish counts as "converted". Riftbound RQs publish a top 64. */
export const CONVERSION_DEPTH = 64;

/**
 * Pseudo-counts used to shrink the conversion index toward 1.0.
 *
 * There are only 64 converting slots per event, so an archetype at 2% of the
 * field expects ~5 of them across a four-event window. Raw converted/expected
 * on that sample swings between 0× and 3× on noise alone, and an unshrunk 0.00×
 * was outranking genuinely dominant decks. Adding K to both sides means a small
 * archetype has to be consistently good (or bad) across the window before its
 * index moves off 1.0.
 */
export const CONVERSION_PRIOR = 5;

/** Matches of evidence at which a win-rate edge is taken at ~half face value. */
export const WINRATE_PRIOR = 300;

export interface CardFreq {
  card: string;
  /** Share of the archetype's lists running at least one copy, [0,1]. */
  play: number;
  /** Mean copies across the lists that run it. */
  avgQty: number;
}

export interface ArchetypeStats {
  /** Legend name — the archetype key, e.g. "Diana, Scorn of the Moon". */
  legend: string;
  /** Display name — the legend's given name, e.g. "Diana". */
  short: string;
  /** Most common champion unit paired with the legend. */
  champion: string | null;
  domains: string[];
  pilots: number;
  /** Share of all decklists across the window, [0,1]. */
  share: number;
  /** Match win rate from reported records, [0,1]. Null when no records exist. */
  winRate: number | null;
  matches: number;
  /** Pilots who finished in the top CONVERSION_DEPTH. */
  converted: number;
  /** Converting slots this archetype's field share entitles it to. */
  expectedConverted: number;
  /**
   * Conversion relative to the field: converted finishes over the number its
   * field share entitles it to. 1.0 = exactly as expected, 2.0 = twice. Shrunk
   * toward 1.0 by CONVERSION_PRIOR so a thin sample can't manufacture a claim.
   */
  conversionIndex: number | null;
  /** Best finish across the window. */
  bestRank: number | null;
  /** Share in the most recent event minus mean share across earlier events. */
  trend: number;
  /** Share in the most recent event alone. */
  latestShare: number;
  /** Core (>=80% of lists) and flex (25–80%) cards, most-played first. */
  core: CardFreq[];
  flex: CardFreq[];
  /** Most-played battlefields, most-played first. */
  battlefields: CardFreq[];
  /** The single best-finishing list, for the "here's the actual deck" slide. */
  bestList: { deck: DeckRow; result: ResultRow; event: string } | null;
}

export type Angle = "dominant" | "riser" | "sleeper" | "trap" | "spice";

export interface SlateEntry extends ArchetypeStats {
  angle: Angle;
  /** Ranking score — how much a piece about this deck is worth making. */
  contentScore: number;
  /** One-line reason, ready to become the carousel's hook. */
  hook: string;
}

/** "14-1-1" → {w,l,d}. Returns null for missing/garbled records. */
export function parseRecord(record: string | null): { w: number; l: number; d: number } | null {
  if (!record) return null;
  const m = record.match(/^(\d+)-(\d+)(?:-(\d+))?$/);
  if (!m) return null;
  return { w: Number(m[1]), l: Number(m[2]), d: Number(m[3] ?? 0) };
}

/** The name a player would say out loud: "Diana, Scorn of the Moon" → "Diana". */
export function shortLegend(legend: string): string {
  return legend.split(",")[0].trim();
}

function modal<T>(values: T[]): T | null {
  const counts = new Map<T, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: T | null = null;
  let bestN = 0;
  for (const [v, n] of counts) {
    if (n > bestN) {
      best = v;
      bestN = n;
    }
  }
  return best;
}

/**
 * Card names are counted case-insensitively. Submitted lists spell the same
 * card both "Ride the Wind" and "Ride The Wind", and counting those separately
 * halves the play rate of a card that is really in 98% of lists — the exact
 * number a piece would put on screen.
 */
interface Tally {
  lists: number;
  copies: number;
  /** Every spelling seen, so the most common one can be displayed. */
  spellings: Map<string, number>;
}

function tallyKey(card: string): string {
  return card.toLowerCase().replace(/\s+/g, " ").trim();
}

function commonest(spellings: Map<string, number>): string {
  return [...spellings.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
}

function add(map: Map<string, Tally>, card: string, qty: number): void {
  const key = tallyKey(card);
  const e = map.get(key) ?? { lists: 0, copies: 0, spellings: new Map() };
  e.lists += 1;
  e.copies += qty;
  e.spellings.set(card, (e.spellings.get(card) ?? 0) + 1);
  map.set(key, e);
}

/** Main-deck card frequencies across a set of lists. */
export function cardFrequencies(decks: DeckRow[], section = "main"): CardFreq[] {
  const tallies = new Map<string, Tally>();
  for (const deck of decks) {
    const cards = deck.sections?.find((s) => s.section === section)?.cards ?? [];
    for (const { card, qty } of cards) add(tallies, card, qty);
  }
  const n = Math.max(1, decks.length);
  return [...tallies.values()]
    .map((e) => ({ card: commonest(e.spellings), play: e.lists / n, avgQty: e.copies / e.lists }))
    .sort((a, b) => b.play - a.play || a.card.localeCompare(b.card));
}

function battlefieldFrequencies(decks: DeckRow[]): CardFreq[] {
  const tallies = new Map<string, Tally>();
  for (const deck of decks) for (const bf of deck.battlefields ?? []) add(tallies, bf, 1);
  const n = Math.max(1, decks.length);
  return [...tallies.values()]
    .map((e) => ({ card: commonest(e.spellings), play: e.lists / n, avgQty: 1 }))
    .sort((a, b) => b.play - a.play || a.card.localeCompare(b.card));
}

interface Pilot {
  deck: DeckRow;
  result: ResultRow | null;
  event: string;
  eventDate: string;
}

/** Join decklists to standings within each event, dropping invalid submissions. */
export function collectPilots(events: EventData[]): Pilot[] {
  const out: Pilot[] = [];
  for (const ev of events) {
    const byPlayer = new Map(ev.results.map((r) => [r.player_id, r]));
    for (const deck of ev.decks) {
      if (deck.valid && deck.valid !== "valid") continue;
      if (!deck.legend) continue;
      out.push({
        deck,
        result: byPlayer.get(deck.player_id) ?? null,
        event: ev.meta.id,
        eventDate: ev.meta.start_date,
      });
    }
  }
  return out;
}

/**
 * Aggregate pilots into archetypes. `events` must be ordered most-recent-first
 * (as loadRecentEvents returns them) — the trend term reads the head of that
 * list as "the latest event".
 */
export function buildArchetypes(events: EventData[]): ArchetypeStats[] {
  const pilots = collectPilots(events);
  const total = Math.max(1, pilots.length);
  const latestEvent = events[0]?.meta.id;
  const latestTotal = Math.max(1, pilots.filter((p) => p.event === latestEvent).length);
  const earlierTotal = Math.max(1, pilots.filter((p) => p.event !== latestEvent).length);

  // Top-N cutoff is per event, so a 1968-player RQ and a 400-player one both
  // contribute the same number of "converted" slots.
  const convertedTotal = pilots.filter((p) => p.result?.rank != null && p.result.rank <= CONVERSION_DEPTH).length;

  const byLegend = new Map<string, Pilot[]>();
  for (const p of pilots) {
    const key = p.deck.legend as string;
    const arr = byLegend.get(key);
    if (arr) arr.push(p);
    else byLegend.set(key, [p]);
  }

  const stats: ArchetypeStats[] = [];
  for (const [legend, group] of byLegend) {
    const decks = group.map((p) => p.deck);

    let w = 0;
    let l = 0;
    let d = 0;
    for (const p of group) {
      const rec = parseRecord(p.result?.record ?? null);
      if (!rec) continue;
      w += rec.w;
      l += rec.l;
      d += rec.d;
    }
    const matches = w + l + d;

    const ranked = group.map((p) => p.result?.rank).filter((r): r is number => r != null);
    const converted = ranked.filter((r) => r <= CONVERSION_DEPTH).length;
    const share = group.length / total;
    const expectedConverted = share * convertedTotal;

    const latest = group.filter((p) => p.event === latestEvent).length / latestTotal;
    const earlier = group.filter((p) => p.event !== latestEvent).length / earlierTotal;

    const freqs = cardFrequencies(decks);
    const best = group
      .filter((p) => p.result?.rank != null)
      .sort((a, b) => (a.result!.rank as number) - (b.result!.rank as number))[0];

    stats.push({
      legend,
      short: shortLegend(legend),
      champion: modal(decks.map((x) => x.champion).filter((c): c is string => !!c)),
      domains: (modal(decks.map((x) => (x.domain ?? []).join("|")).filter(Boolean)) ?? "").split("|").filter(Boolean),
      pilots: group.length,
      share,
      winRate: matches > 0 ? (w + d * 0.5) / matches : null,
      matches,
      converted,
      expectedConverted,
      conversionIndex:
        convertedTotal > 0
          ? (converted + CONVERSION_PRIOR) / (expectedConverted + CONVERSION_PRIOR)
          : null,
      bestRank: ranked.length ? Math.min(...ranked) : null,
      trend: latest - earlier,
      latestShare: latest,
      core: freqs.filter((f) => f.play >= 0.8),
      flex: freqs.filter((f) => f.play >= 0.25 && f.play < 0.8),
      battlefields: battlefieldFrequencies(decks),
      bestList: best ? { deck: best.deck, result: best.result as ResultRow, event: best.event } : null,
    });
  }

  return stats.sort((a, b) => b.pilots - a.pilots);
}

/**
 * Win rate across every pilot in the window — the line an archetype has to beat.
 * Not exactly 50%: draws, byes and drops all pull it off centre, so it is
 * measured rather than assumed.
 */
export function fieldWinRate(stats: ArchetypeStats[]): number {
  const matches = stats.reduce((t, a) => t + a.matches, 0);
  if (matches === 0) return 0.5;
  return stats.reduce((t, a) => t + (a.winRate ?? 0) * a.matches, 0) / matches;
}

/** Win-rate edge over the field, damped by how many matches back it. */
export function winRateEdge(a: ArchetypeStats, baseline: number): number {
  if (a.winRate == null || a.matches === 0) return 0;
  return (a.winRate - baseline) * (a.matches / (a.matches + WINRATE_PRIOR));
}

/**
 * Pick the editorial angle. Order matters: a deck that is both big and
 * underperforming is a "trap" piece (the contrarian take travels further than
 * "the popular deck is popular"), and a small deck that is beating the field is
 * a "sleeper" before it is anything else.
 */
export function classify(a: ArchetypeStats, baseline: number): Angle {
  const conv = a.conversionIndex ?? 1;
  const edge = winRateEdge(a, baseline);
  // "Popular enough that telling people to stop is useful" vs "a pillar of the
  // format". Different thresholds because they answer different questions.
  const popular = a.share >= 0.02;
  const big = a.share >= 0.05;
  if (popular && (conv < 0.85 || edge < -0.015)) return "trap";
  if (!big && conv >= 1.15 && edge > 0.015) return "sleeper";
  if (a.trend >= 0.02 && a.latestShare >= 0.03) return "riser";
  if (big && edge >= 0) return "dominant";
  return "spice";
}

const HOOKS: Record<Angle, (a: ArchetypeStats, baseline: number) => string> = {
  dominant: (a) =>
    `${a.short} is ${pct(a.share)} of the field and still converting at ${x(a.conversionIndex)} — here's the list and why it works.`,
  riser: (a) =>
    `${a.short} gained ${pctDelta(a.trend)} of the field in one event and wins ${pct(a.winRate)} of its matches. This is where the meta is moving.`,
  sleeper: (a) =>
    `Only ${pct(a.share)} of players brought ${a.short} — they converted to Top 64 at ${x(a.conversionIndex)} the expected rate.`,
  trap: (a, b) =>
    `${pct(a.share)} of the field played ${a.short} and it wins ${pct(a.winRate)} of its matches (field: ${pct(b)}). Read this before you sleeve it up.`,
  spice: (a) =>
    `${a.pilots} players brought ${a.short}${a.bestRank ? `, best finish ${ordinal(a.bestRank)}` : ""} — ${pct(a.winRate)} match win.`,
};

function pct(x: number | null): string {
  return x == null ? "—" : `${(x * 100).toFixed(1)}%`;
}
function pctDelta(x: number): string {
  return `${x >= 0 ? "+" : ""}${(x * 100).toFixed(1)}%`;
}
function x(v: number | null): string {
  return v == null ? "—" : `${v.toFixed(2)}×`;
}
export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}

/**
 * Rank archetypes by how much a piece about them is worth making.
 *
 * The score deliberately does NOT just reward size. A carousel about the #1
 * deck is worth making, but so is one about the 3%-of-field deck converting at
 * twice the rate — that is the piece nobody else has posted yet. Four terms:
 *   reach     — how many people care (sqrt of share, so #1 doesn't swamp)
 *   edge      — how far its win rate sits from the field, damped by sample
 *   surprise  — how far its conversion sits from expected, after shrinkage
 *   news      — how much it moved since the previous events
 *
 * Underperformance is scored ASYMMETRICALLY. "This popular deck is quietly
 * losing" is a piece; "this deck nobody plays is bad" is not, however large the
 * win-rate gap. So a negative edge is scaled by how much of the field actually
 * has to hear it, while a positive edge counts in full.
 *
 * `minPilots`/`minShare` floor out archetypes too thin to say anything true
 * about — on a four-event, ~6,000-list window every statistic below that is a
 * coin flip.
 */
export function scoreSlate(stats: ArchetypeStats[], minPilots = 30, minShare = 0.015): SlateEntry[] {
  const baseline = fieldWinRate(stats);
  return stats
    .filter((a) => a.pilots >= minPilots && a.share >= minShare)
    .map((a) => {
      const reach = Math.sqrt(a.share);
      const edge = winRateEdge(a, baseline);
      const audience = Math.min(1, a.share / 0.05);
      const edgeTerm = Math.abs(edge) * (edge >= 0 ? 1 : audience);
      const surprise = a.conversionIndex == null ? 0 : Math.min(1.2, Math.abs(a.conversionIndex - 1)) * audience;
      const news = Math.min(1, Math.abs(a.trend) / 0.05);
      const angle = classify(a, baseline);
      return {
        ...a,
        angle,
        contentScore: reach * 1.0 + edgeTerm * 3.0 + surprise * 0.6 + news * 0.35,
        hook: HOOKS[angle](a, baseline),
      };
    })
    .sort((a, b) => b.contentScore - a.contentScore);
}
