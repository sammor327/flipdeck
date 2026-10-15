// Reader for Rift Registry's per-event tournament exports — the owner's other
// project (github: sammor327/riftregistry, live at riftregistry.com). Each
// event file carries the full standings AND every submitted decklist, which is
// what the deck-content pipeline is built on.
//
// Resolution order per file, mirroring src/lib/social/riftRegistry.ts:
//   1. local RIFT_REGISTRY_LOCAL/…   (the sibling repo's Working Files/data)
//   2. HTTP  RIFT_REGISTRY_URL/data/…  (default https://riftregistry.com)
//
// Local wins here (the reverse of the social bridge) because the event files
// are 5–14 MB each and a content run reads several of them; the social bridge
// reads one small table and runs in production, so it prefers the live site.

import { existsSync, readFileSync } from "fs";
import { join } from "path";

const HEADERS = { "User-Agent": "flipdeck/1.0 (+https://github.com/sammor327/flipdeck)" };

export interface EventMeta {
  id: string;
  name: string;
  start_date: string;
  file: string;
}

/** A row of the final standings. `rank` is null for players with no reported result. */
export interface ResultRow {
  rank: number | null;
  player_id: number;
  player_name: string | null;
  tag: string | null;
  record: string | null;
  match_points: number | null;
  match_win_pct: number | null;
  legend: string | null;
  deck_name: string | null;
  status: string;
}

export interface DeckSection {
  section: "main" | "rune_pool" | "sideboard" | string;
  cards: { card: string; qty: number }[];
}

/** A submitted decklist. Joined to a ResultRow by player_id. */
export interface DeckRow {
  player_id: number;
  player_name: string | null;
  deck_name: string | null;
  legend: string | null;
  champion: string | null;
  domain: string[];
  battlefields: string[];
  main_size: number;
  side_size: number;
  valid: string;
  sections: DeckSection[];
}

export interface EventData {
  meta: { id: string; name: string; start_date: string; total_players: number | null; set_format: string | null };
  results: ResultRow[];
  decks: DeckRow[];
}

/** A card as the Registry knows it — art included, keyed by the same name the decklists use. */
export interface RegistryCard {
  cardName: string;
  cardId: string | null;
  type: string | null;
  domains: string[];
  energy: number | null;
  might: number | null;
  power: number | null;
  text: string | null;
  imageUrl: string | null;
  imageUrlFull: string | null;
}

function localDir(): string {
  return (
    process.env.RIFT_REGISTRY_LOCAL ||
    join(process.cwd(), "..", "riftregistry", "Working Files", "data")
  );
}
function baseUrl(): string {
  return (process.env.RIFT_REGISTRY_URL || "https://riftregistry.com").replace(/\/$/, "");
}

async function readJson<T>(relPath: string): Promise<T> {
  const file = join(localDir(), relPath);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as T;

  const res = await fetch(`${baseUrl()}/data/${relPath}`, {
    headers: HEADERS,
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`rift registry: ${relPath} → HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** Path to the Registry's local card-art directory, or null when it isn't checked out. */
export function localArtDir(): string | null {
  const dir = join(localDir(), "cards", "full");
  return existsSync(dir) ? dir : null;
}

/** Every event with a published export, most recent first. */
export async function listEvents(): Promise<EventMeta[]> {
  const index = await readJson<{ events: EventMeta[] }>("events/_index.json");
  return [...index.events].sort((a, b) => (a.start_date < b.start_date ? 1 : -1));
}

/**
 * Events that are actually usable as content: finished, with standings AND
 * decklists attached. Future/announced events appear in the index with an
 * almost-empty file, and one without decklists can't be broken down.
 */
export async function loadRecentEvents(count: number): Promise<EventData[]> {
  const out: EventData[] = [];
  for (const meta of await listEvents()) {
    if (out.length >= count) break;
    let raw: {
      event: { id: string; name: string; start_date: string; total_players: number | null; set_format: string | null };
      results?: { rows?: ResultRow[] };
      decks?: { rows?: DeckRow[] };
    };
    try {
      raw = await readJson(`events/${meta.file}`);
    } catch {
      continue; // an index entry whose file isn't published yet
    }
    const results = raw.results?.rows ?? [];
    const decks = raw.decks?.rows ?? [];
    if (results.length === 0 || decks.length === 0) continue;
    out.push({ meta: raw.event, results, decks });
  }
  return out;
}

/** cardName → card, for art, domains, energy and rules text. */
export async function loadCards(): Promise<Map<string, RegistryCard>> {
  const raw = await readJson<RegistryCard[] | Record<string, unknown>>("cards.json");
  const rows: RegistryCard[] = Array.isArray(raw)
    ? raw
    : ((Object.values(raw).find(Array.isArray) as RegistryCard[]) ?? []);
  return new Map(rows.map((c) => [c.cardName, c]));
}
