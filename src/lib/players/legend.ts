// One legend's Best Of race, reduced from the Registry exports: at every
// Regional Qualifier, who was the top-placed pilot on exactly this legend
// (full name, so "Master Yi, Wuju Bladesman" and "Wuju Master" race apart),
// the legend's aggregate numbers across every pilot who fielded it, and the
// race winners' registered decklists for the carousel.
//
// Note the difference from the site's Best Of: riftregistry.com races per
// CHAMPION ("Master Yi"), this races per legend because the card is about one
// legend's art and one legend's deck.

import path from "path";
import { artFileName, lookup, type CatalogCard } from "../decks/catalog";
import { imageSize } from "../decks/imagesize";
import { shortEventName, tierLabel } from "./build";
import type { LegendCardConfig } from "./legend-roster";
import type {
  LegendBattlefield,
  LegendCardData,
  LegendDeck,
  LegendDeckCard,
  LegendRaceRow,
  LegendRunRound,
} from "./legend-shape";
import {
  championOf,
  DAY2_CUT_MP,
  legendKey,
  matchPoints,
  parseRecord,
  portraitFor,
  RQ_TIER_RANK,
  type RegistryData,
  type RegistryEvent,
  type RegistryRow,
} from "./registry";

const HEAD_TARGET = 210;
const ANCHOR = { x: 330, y: 260 };

/** Art files the carousel needs, by vendored filename, with where to fetch each. */
export type ArtWants = Map<string, string>;

function tallHeadshot(data: RegistryData, playerId: number): string | null {
  const p = data.players.get(playerId);
  if (!p?.hasHeadshot || /default-tall/.test(p.headshotTall)) return null;
  return `${playerId}.png`;
}

function squareHeadshot(data: RegistryData, playerId: number): string | null {
  const p = data.players.get(playerId);
  if (!p?.hasHeadshot || /default-square/.test(p.headshotSquare)) return null;
  return `square/${playerId}.png`;
}

function resolveCard(catalog: Map<string, CatalogCard>, name: string, qty: number, wants: ArtWants): LegendDeckCard {
  const meta = lookup(catalog, name);
  const art = meta ? artFileName(meta) : null;
  if (art && meta?.artUrl) wants.set(art, meta.artUrl);
  return { card: meta?.name ?? name, qty, art };
}

interface RoundsExport {
  total_rounds?: number;
  pairings_per_round?: { matches: Record<string, unknown>[] }[];
  byes_per_round?: { player_ids?: number[] }[];
}

type Pairing = {
  result?: string;
  winner?: { player_id: number };
  loser?: { player_id: number };
  player_a?: { player_id: number };
  player_b?: { player_id: number };
};

/** The pilot's rounds at the event: W / L / D with the opponent, or a bye. */
function runFor(rounds: RoundsExport | undefined, playerId: number, data: RegistryData, eventId: string): LegendRunRound[] {
  if (!rounds?.pairings_per_round) return [];
  const byRow = new Map<number, RegistryRow>();
  for (const r of data.rows) if (r.event === eventId) byRow.set(r.player_id, r);
  const opponentOf = (id: number) => {
    const row = byRow.get(id);
    const legend = row?.legend ?? null;
    const champ = championOf(legend);
    return {
      tag: row?.tag ?? row?.player_name ?? String(id),
      legend,
      art: portraitFor(data, legend, champ)?.file ?? null,
    };
  };
  const out: LegendRunRound[] = [];
  const found = new Map<number, LegendRunRound>();
  rounds.pairings_per_round.forEach((rd, i) => {
    const round = i + 1;
    const bye = rounds.byes_per_round?.[i]?.player_ids?.includes(playerId);
    if (bye) {
      found.set(round, { round, result: "bye", opponent: null });
      return;
    }
    for (const m of rd.matches as Pairing[]) {
      if (m.result === "draw") {
        const a = m.player_a?.player_id;
        const b = m.player_b?.player_id;
        if (a === playerId || b === playerId) {
          found.set(round, { round, result: "draw", opponent: opponentOf(a === playerId ? (b as number) : (a as number)) });
          return;
        }
      } else if (m.winner?.player_id === playerId) {
        found.set(round, { round, result: "win", opponent: opponentOf(m.loser?.player_id as number) });
        return;
      } else if (m.loser?.player_id === playerId) {
        found.set(round, { round, result: "loss", opponent: opponentOf(m.winner?.player_id as number) });
        return;
      }
    }
  });
  // Rounds after the pilot's last result are the cut they did not reach;
  // a hole BEFORE it is a pairing the export lost, shown rather than closed
  // up so the numbering stays honest against the record.
  const last = Math.max(0, ...found.keys());
  for (let round = 1; round <= last; round++) {
    out.push(found.get(round) ?? { round, result: "unknown", opponent: null });
  }
  return out;
}

interface DeckExport {
  player_id: number;
  deck_name?: string | null;
  legend?: string | null;
  champion?: string | null;
  domain?: string[];
  battlefields?: string[];
  sections?: { section: string; cards: { card: string; qty: number }[] }[];
}

async function deckFor(
  data: RegistryData,
  ev: RegistryEvent,
  row: RegistryRow,
  catalog: Map<string, CatalogCard>,
  wants: ArtWants
): Promise<LegendDeck | null> {
  const buf = await data.resolve(`events/${ev.id}.json`);
  if (!buf) return null;
  const doc = JSON.parse(buf.toString("utf8")) as { decks?: { rows?: DeckExport[] }; rounds?: RoundsExport };
  const deck = (doc.decks?.rows ?? []).find((d) => d.player_id === row.player_id);
  if (!deck) return null;
  const run = runFor(doc.rounds, row.player_id, data, ev.id);

  const section = (name: string) => deck.sections?.find((s) => s.section === name)?.cards ?? [];
  const main = section("main").map((c) => resolveCard(catalog, c.card, c.qty, wants));
  const sideboard = section("sideboard").map((c) => resolveCard(catalog, c.card, c.qty, wants));
  const runes = section("rune_pool").map((c) => ({ domain: c.card.replace(/\s+Rune$/i, ""), qty: c.qty }));
  const battlefields: LegendBattlefield[] = (deck.battlefields ?? []).map((b) => {
    const card = resolveCard(catalog, b, 1, wants);
    return { card: card.card, art: card.art, landscape: false };
  });
  const champion = deck.champion ? resolveCard(catalog, deck.champion, 1, wants) : null;

  return {
    event: ev.id,
    eventName: shortEventName(ev),
    city: shortEventName(ev).replace(/^RQ\s+/, "").toUpperCase(),
    date: ev.start_date,
    rank: row.rank as number,
    record: row.record ?? "0-0-0",
    playerId: row.player_id,
    tag: row.tag ?? row.player_name ?? String(row.player_id),
    headshot: squareHeadshot(data, row.player_id),
    headshotTall: tallHeadshot(data, row.player_id),
    deckName: deck.deck_name ?? null,
    champion,
    domains: deck.domain ?? [],
    main,
    battlefields,
    runes,
    sideboard,
    run,
    set: ev.set ? ev.set.toLowerCase().replace(/[^a-z0-9]/g, "") : null,
  };
}

export async function buildLegendCard(
  cfg: LegendCardConfig,
  data: RegistryData,
  catalog: Map<string, CatalogCard>,
  wants: ArtWants
): Promise<LegendCardData> {
  const target = legendKey(cfg.legend);
  const champion = championOf(cfg.legend) ?? cfg.legend;
  const title = cfg.legend.slice(champion.length).replace(/^[\s,-]+/, "");

  const events = [...data.events.values()]
    .filter((e) => e.tierRank >= RQ_TIER_RANK && (e.status ?? "").trim() === "Completed")
    .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? ""));

  let wins = 0;
  let losses = 0;
  let ties = 0;
  let day2s = 0;
  let top8s = 0;
  let titles = 0;
  const pilots = new Set<number>();
  const race: LegendRaceRow[] = [];
  const decks: LegendDeck[] = [];

  for (const ev of events) {
    const rows = data.rows.filter((r) => r.event === ev.id && r.legend && legendKey(r.legend) === target);
    if (rows.length === 0) continue;
    for (const r of rows) {
      const rec = parseRecord(r.record);
      wins += rec.w;
      losses += rec.l;
      ties += rec.t;
      pilots.add(r.player_id);
      if (r.rank != null) {
        if (matchPoints(r) >= DAY2_CUT_MP) day2s++;
        if (r.rank <= 8) top8s++;
        if (r.rank === 1) titles++;
      }
    }
    const ranked = rows.filter((r) => r.rank != null).sort((a, b) => (a.rank as number) - (b.rank as number));
    if (ranked.length === 0) continue;
    const w = ranked[0];
    race.push({
      event: ev.id,
      eventName: shortEventName(ev),
      city: shortEventName(ev).replace(/^RQ\s+/, "").toUpperCase(),
      kind: tierLabel(ev.tier),
      date: ev.start_date,
      rank: w.rank as number,
      record: w.record ?? "0-0-0",
      playerId: w.player_id,
      tag: w.tag ?? w.player_name ?? String(w.player_id),
      headshot: squareHeadshot(data, w.player_id),
      day2: matchPoints(w) >= DAY2_CUT_MP,
      won: w.rank === 1,
      fielded: rows.length,
    });
    const deck = await deckFor(data, ev, w, catalog, wants);
    if (deck) decks.push(deck);
  }

  const played = wins + losses + ties;

  // Hero placement: scale the art so the head is `headTarget` tall and lands
  // on the anchor, which is where a player's face sits on the player cards.
  const file = path.join(process.cwd(), "public", "legends", cfg.hero.file);
  const size = imageSize(file);
  if (!size) throw new Error(`cannot read ${file}`);
  const headTarget = cfg.hero.headTarget ?? HEAD_TARGET;
  const anchor = cfg.hero.anchor ?? ANCHOR;
  const scale = headTarget / (cfg.hero.focal.head * size.height);
  const height = Math.round(size.height * scale);
  const width = size.width * scale;
  const hero = {
    file: cfg.hero.file,
    left: Math.round(anchor.x - cfg.hero.focal.cx * width),
    top: Math.round(anchor.y - cfg.hero.focal.cy * height),
    height,
    anchor,
  };

  return {
    slug: cfg.slug,
    legend: cfg.legend,
    champion,
    title,
    portrait: portraitFor(data, cfg.legend, champion)?.file ?? null,
    hero,
    race,
    wins,
    losses,
    ties,
    matchWinPct: played ? (wins + ties / 3) / played : 0,
    pilots: pilots.size,
    events: race.length,
    day2s,
    top8s,
    titles,
    decks,
  };
}
