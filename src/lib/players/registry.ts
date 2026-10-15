// Rift Registry's per-event exports, reduced to one player's career the way
// the site itself does it.
//
// The rules are a port of `careerSummary` in the Registry bundle
// (riftregistry/Working Files/scripts/src/bundle/01-data.js, Feature #132),
// so a number on a card can be checked against the site's Top Players board:
//
//   * Only events at Regional Qualifier tier or above count. The tier comes
//     from `event.provenance.tier` when the export carries one and from the
//     event-id prefix otherwise (the older RQ exports have no provenance
//     block at all). Showdown Series events sit below the floor, so a 2nd at
//     Showdown Germany is not a "final" here, exactly as on the site.
//   * A rank is a placement only once the event is Completed.
//   * Events counts registrations: a no-show row still attended.
//   * Day 2 = 18 or more match points (6-2 after the eight Day 1 rounds).
//   * Best Of = the top-ranked pilot on each champion at each event, judged
//     across every row of that event.
//
// Data resolution: the sibling checkout's `Working Files/data` first (it is
// the source the site is built from), then the public JSON on
// riftregistry.com. Both carry the same per-event files.

import { existsSync, readFileSync } from "fs";
import { join } from "path";

export interface RegistryEvent {
  id: string;
  name: string;
  city: string | null;
  start_date: string | null;
  status: string | null;
  tier: string;
  tierRank: number;
  total_players: number | null;
  /** "Origins", "Spiritforged", "Unleashed", "Vendetta"... as the export spells it. */
  set: string | null;
}

export interface RegistryRow {
  event: string;
  player_id: number;
  tag: string | null;
  player_name: string | null;
  rank: number | null;
  record: string | null;
  match_points: number | null;
  match_win_pct: number | null;
  legend: string | null;
  deck_name: string | null;
  status: string | null;
}

export interface RegistryPlayer {
  playerId: number;
  firstName: string;
  lastName: string;
  gamertag: string;
  legend: string | null;
  headshotTall: string;
  headshotSquare: string;
  hasHeadshot: boolean;
}

export interface LegendPortrait {
  slug: string;
  legend: string;
  champion: string;
  file: string;
}

export interface RegistryData {
  events: Map<string, RegistryEvent>;
  rows: RegistryRow[];
  players: Map<number, RegistryPlayer>;
  /** Keyed by championKey; the champion's FIRST listed legend, a fallback only. */
  portraits: Map<string, LegendPortrait>;
  /** Keyed by legendKey of the full "Champion, Title" name. The lookup to use. */
  portraitsByLegend: Map<string, LegendPortrait>;
  /** Reads a path relative to the data root, locally or from the site. */
  resolve: (rel: string) => Promise<Buffer | null>;
}

const TIER_RANK: Record<string, number> = {
  worlds: 5,
  regional_championship: 4,
  regional_qualifier: 3,
  premier: 2,
  showdown_series: 2,
  summoner_skirmish: 1,
  challenge_series: 1,
  casual: 1,
  other: 0,
};

/** The Registry's broadcast floor: Regional Qualifier and above. */
export const RQ_TIER_RANK = TIER_RANK.regional_qualifier;

/** Day 2 cut in match points, as the Registry's day-2 surface defines it. */
export const DAY2_CUT_MP = 18;

function tierFromPrefix(id: string): string {
  const u = id.toUpperCase();
  if (u.startsWith("PRC-")) return "casual";
  if (u.startsWith("RQ-") || u.startsWith("RO-")) return "regional_qualifier";
  if (u.startsWith("RC-")) return "regional_championship";
  if (u.startsWith("SDS-") || u.startsWith("SHOWDOWN-")) return "showdown_series";
  if (u.startsWith("CHS-")) return "challenge_series";
  if (u.startsWith("SS-")) return "summoner_skirmish";
  if (u.startsWith("WC-") || u.startsWith("W-")) return "worlds";
  return "other";
}

function baseUrl(): string {
  return (process.env.RIFT_REGISTRY_URL || "https://riftregistry.com").replace(/\/$/, "");
}

function localDir(): string {
  return process.env.RIFT_REGISTRY_LOCAL || join(process.cwd(), "..", "riftregistry", "Working Files", "data");
}

async function readRel(rel: string): Promise<Buffer | null> {
  const local = join(localDir(), rel);
  if (existsSync(local)) return readFileSync(local);
  try {
    const res = await fetch(`${baseUrl()}/data/${rel.replace(/\\/g, "/")}`, {
      headers: { "user-agent": "flipdeck/1.0 (player profiles)" },
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}

async function readJson<T>(rel: string): Promise<T | null> {
  const buf = await readRel(rel);
  if (!buf) return null;
  try {
    return JSON.parse(buf.toString("utf8")) as T;
  } catch {
    return null;
  }
}

interface EventExport {
  event: {
    id: string;
    name: string;
    city?: string | null;
    start_date?: string | null;
    status?: string | null;
    total_players?: number | null;
    set_format?: string | null;
    provenance?: { tier?: string | null } | null;
  };
  results?: { rows?: RegistryRow[] };
}

export async function loadRegistry(): Promise<RegistryData> {
  const index = await readJson<{ events: { id: string; file: string }[] }>("events/_index.json");
  if (!index) throw new Error(`Rift Registry event index not found locally (${localDir()}) or at ${baseUrl()}`);

  const events = new Map<string, RegistryEvent>();
  const rows: RegistryRow[] = [];
  for (const entry of index.events) {
    const doc = await readJson<EventExport>(`events/${entry.file}`);
    if (!doc?.event) continue;
    const ev = doc.event;
    const prov = ev.provenance?.tier ?? null;
    const tier = prov && TIER_RANK[prov] !== undefined ? prov : tierFromPrefix(ev.id);
    events.set(ev.id, {
      id: ev.id,
      name: ev.name,
      city: ev.city ?? null,
      start_date: ev.start_date ?? null,
      status: ev.status ?? null,
      tier,
      tierRank: TIER_RANK[tier] ?? 0,
      total_players: ev.total_players ?? null,
      set: ev.set_format ?? null,
    });
    for (const r of doc.results?.rows ?? []) rows.push({ ...r, event: ev.id });
  }

  const players = new Map<number, RegistryPlayer>();
  for (const p of (await readJson<RegistryPlayer[]>("players.json")) ?? []) players.set(p.playerId, p);

  // A champion can have more than one legend with different art (Master Yi:
  // "Wuju Bladesman" and "Wuju Master"), so the portrait must be looked up by
  // the full legend name; the champion map only breaks ties for rows that
  // carry a champion but no legend, and keeps the first-listed legend for it.
  const portraits = new Map<string, LegendPortrait>();
  const portraitsByLegend = new Map<string, LegendPortrait>();
  const idx = await readJson<{ legends: Record<string, { legend: string; champion: string; file: string }> }>(
    "legends/index.json"
  );
  for (const [slug, v] of Object.entries(idx?.legends ?? {})) {
    if (slug.startsWith("500x500")) continue;
    const portrait = { slug, legend: v.legend, champion: v.champion, file: v.file };
    portraitsByLegend.set(legendKey(v.legend), portrait);
    if (!portraits.has(championKey(v.champion))) portraits.set(championKey(v.champion), portrait);
  }

  return { events, rows, players, portraits, portraitsByLegend, resolve: readRel };
}

/** The champion half of a legend name, whichever separator the source used. */
export function championOf(legend: string | null | undefined): string | null {
  if (!legend) return null;
  const cut = legend.search(/,| - /);
  const champ = (cut > 0 ? legend.slice(0, cut) : legend).trim();
  return champ || null;
}

export function championKey(champion: string): string {
  return champion.toLowerCase().replace(/[^a-z]/g, "");
}

/** "Master Yi, Wuju Bladesman" and "Master Yi - Wuju Bladesman" are the same legend. */
export function legendKey(legend: string): string {
  return legend.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** The portrait for a row: by full legend name first, by champion only as a fallback. */
export function portraitFor(
  data: RegistryData,
  legend: string | null | undefined,
  champion: string | null | undefined
): LegendPortrait | null {
  if (legend) {
    const hit = data.portraitsByLegend.get(legendKey(legend));
    if (hit) return hit;
  }
  if (champion) return data.portraits.get(championKey(champion)) ?? null;
  return null;
}

// Legacy fallback for rows with no legend, in the Registry's own seed order
// (first substring hit wins, so "Master Yi" must come before "Yi").
const CHAMPION_SEED = [
  "Annie", "Azir", "Ahri", "Darius", "Diana", "Draven", "Ezreal", "Fiora", "Garen", "Irelia", "Ivern", "Jax",
  "Jhin", "Jinx", "Kai'Sa", "Kaisa", "Kha'Zix", "Khazix", "LeBlanc", "Leblanc", "Lee Sin", "Leona", "Lillia",
  "Lucian", "Lux", "Master Yi", "Yi", "Miss Fortune", "Ornn", "Poppy", "Pyke", "Rek'Sai", "Reksai", "Renata Glasc",
  "Rengar", "Rumble", "Sett", "Sivir", "Teemo", "Vex", "Vi", "Viktor", "Volibear", "Yasuo",
];

export function championFor(row: RegistryRow): string | null {
  const fromLegend = championOf(row.legend);
  if (fromLegend) return fromLegend;
  const deck = row.deck_name;
  if (!deck) return null;
  const lower = deck.toLowerCase();
  for (const c of CHAMPION_SEED) if (lower.includes(c.toLowerCase())) return c;
  return null;
}

export function parseRecord(record: string | null | undefined): { w: number; l: number; t: number } {
  const m = /^(\d+)-(\d+)(?:-(\d+))?/.exec(record ?? "");
  if (!m) return { w: 0, l: 0, t: 0 };
  return { w: Number(m[1]), l: Number(m[2]), t: Number(m[3] ?? 0) };
}

/** Match points as carde.io scores them: three a win, one a tie. */
export function matchPoints(row: RegistryRow): number {
  if (row.match_points != null) return row.match_points;
  const { w, t } = parseRecord(row.record);
  return 3 * w + t;
}

/** `event::championKey` to the player_id of the top-ranked pilot on that champion at that event. */
export function bestOfIndex(data: RegistryData): Map<string, number> {
  const best = new Map<string, { rank: number; player: number }>();
  for (const r of data.rows) {
    if (r.rank == null) continue;
    const champ = championFor(r);
    if (!champ) continue;
    const key = `${r.event}::${championKey(champ)}`;
    const cur = best.get(key);
    if (!cur || r.rank < cur.rank) best.set(key, { rank: r.rank, player: r.player_id });
  }
  const out = new Map<string, number>();
  for (const [k, v] of best) out.set(k, v.player);
  return out;
}

export interface CareerRow {
  event: RegistryEvent;
  row: RegistryRow;
  champion: string | null;
  mp: number;
  /** Counts as a placement: the event is Completed and the row has a rank. */
  ranked: boolean;
  day2: boolean;
  bestOf: boolean;
}

/**
 * Every row for these player ids at events on or above `minTierRank`, oldest
 * event first. Merging ids into one person is the caller's business; this
 * returns every row so the caller can see duplicates.
 */
export function careerRows(ids: number[], data: RegistryData, minTierRank = RQ_TIER_RANK): CareerRow[] {
  const bestOf = bestOfIndex(data);
  const idSet = new Set(ids);
  const out: CareerRow[] = [];
  for (const r of data.rows) {
    if (!idSet.has(r.player_id)) continue;
    const ev = data.events.get(r.event);
    if (!ev || ev.tierRank < minTierRank) continue;
    const champion = championFor(r);
    const ranked = r.rank != null && (ev.status ?? "").trim() === "Completed";
    const mp = matchPoints(r);
    out.push({
      event: ev,
      row: r,
      champion,
      mp,
      ranked,
      day2: ranked && mp >= DAY2_CUT_MP,
      bestOf: ranked && champion != null && bestOf.get(`${r.event}::${championKey(champion)}`) === r.player_id,
    });
  }
  out.sort((a, b) => (a.event.start_date ?? "").localeCompare(b.event.start_date ?? ""));
  return out;
}
