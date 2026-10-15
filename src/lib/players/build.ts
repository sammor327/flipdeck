// One Registry career becomes one PlayerProfile: the numbers on the card plus
// the per-event rows behind them, so a caption or a reviewer can trace every
// figure back to a standings row.

import type { BestOf, PlayerProfile, ProfileResult } from "./shape";
import {
  careerRows,
  championKey,
  parseRecord,
  portraitFor,
  type CareerRow,
  type RegistryData,
  type RegistryEvent,
} from "./registry";
import type { RosterEntry } from "./roster";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Riftbound Regional Qualifier - Los Angeles" or "Regional Qualifier: Atlanta" to "RQ Los Angeles". */
export function shortEventName(ev: RegistryEvent): string {
  if (ev.city) return `RQ ${ev.city}`;
  const name = ev.name.replace(/\s+Main Event\s*$/i, "").trim();
  // "Riftbound - Houston Regional Qualifier" puts the city first.
  const cityFirst = /^Riftbound\s*-\s*(.+?)\s+Regional Qualifier$/i.exec(name);
  if (cityFirst) return `RQ ${cityFirst[1].trim()}`;
  // "Riftbound Regional Qualifier - Vancouver", "Regional Qualifier: Atlanta".
  const cityLast = /^(?:Riftbound\s+)?Regional Qualifier\s*[:-]?\s*(.+)$/i.exec(name);
  if (cityLast) return `RQ ${cityLast[1].trim()}`;
  return name;
}

const TIER_LABEL: Record<string, string> = {
  worlds: "WORLD CHAMPIONSHIP",
  regional_championship: "REGIONAL CHAMPIONSHIP",
  regional_qualifier: "REGIONAL QUALIFIER",
  showdown_series: "SHOWDOWN SERIES",
  premier: "PREMIER",
};

export function tierLabel(tier: string): string {
  return TIER_LABEL[tier] ?? tier.replace(/_/g, " ").toUpperCase();
}

function monthLabel(date: string | null): string {
  if (!date) return "";
  const [y, m] = date.split("-").map(Number);
  return `${MONTHS[(m ?? 1) - 1]} ${y}`;
}

/**
 * Finishes worse than this are left off the card entirely (Sam, 2026-10-12):
 * not on the timeline, not in Events, not in the record or the win rate, so
 * the numbers on a card always agree with the dots beside them.
 */
export const MAX_RANK = 1000;

export function buildProfile(
  entry: RosterEntry,
  data: RegistryData,
  opts?: { minTierRank?: number; maxRank?: number }
): PlayerProfile {
  const maxRank = opts?.maxRank ?? MAX_RANK;
  // Roster-supplied legends for rows the Registry left blank. Written onto the
  // shared rows before anything derives from them, so the Best Of index sees
  // the same legend the timeline dot shows.
  if (entry.legends) {
    const ids = new Set(entry.ids);
    for (const r of data.rows) {
      if (!r.legend && ids.has(r.player_id) && entry.legends[r.event]) r.legend = entry.legends[r.event];
    }
  }
  const rows = careerRows(entry.ids, data, opts?.minTierRank);

  // One row per event for the placement numbers: when two merged ids both
  // registered at one event (Talion at Houston), the ranked row with the
  // better finish is the one that happened; the other is the empty duplicate.
  const byEvent = new Map<string, CareerRow>();
  for (const r of rows) {
    const cur = byEvent.get(r.event.id);
    if (!cur) {
      byEvent.set(r.event.id, r);
      continue;
    }
    const curRank = cur.ranked ? (cur.row.rank ?? Infinity) : Infinity;
    const newRank = r.ranked ? (r.row.rank ?? Infinity) : Infinity;
    if (newRank < curRank) byEvent.set(r.event.id, r);
  }
  const career = [...byEvent.values()]
    .filter((r) => !(r.ranked && (r.row.rank as number) > maxRank))
    .sort((a, b) => (a.event.start_date ?? "").localeCompare(b.event.start_date ?? ""));

  let wins = 0;
  let losses = 0;
  let ties = 0;
  let day2s = 0;
  let top8s = 0;
  let titles = 0;
  let bestFinish: number | null = null;
  const bestOfByChamp = new Map<string, BestOf>();
  const results: ProfileResult[] = [];

  for (const r of career) {
    const rec = parseRecord(r.row.record);
    wins += rec.w;
    losses += rec.l;
    ties += rec.t;
    if (r.ranked) {
      const rank = r.row.rank as number;
      if (bestFinish === null || rank < bestFinish) bestFinish = rank;
      if (rank === 1) titles++;
      if (rank <= 8) top8s++;
      if (r.day2) day2s++;
      if (r.bestOf && r.champion) {
        const key = championKey(r.champion);
        const portrait = portraitFor(data, r.row.legend, r.champion);
        const cur = bestOfByChamp.get(key) ?? {
          champion: r.champion,
          legend: r.row.legend ?? r.champion,
          count: 0,
          art: portrait ? portrait.file : null,
          events: [],
        };
        cur.count++;
        cur.events.unshift(r.event.id);
        bestOfByChamp.set(key, cur);
      }
    }
    results.push({
      event: r.event.id,
      eventName: shortEventName(r.event),
      city: shortEventName(r.event).replace(/^RQ\s+/, "").toUpperCase(),
      kind: tierLabel(r.event.tier),
      date: r.event.start_date,
      rank: r.ranked ? r.row.rank : null,
      record: r.row.record ?? "0-0-0",
      legend: r.row.legend,
      champion: r.champion,
      art: portraitFor(data, r.row.legend, r.champion)?.file ?? null,
      day2: r.day2,
      bestOf: r.bestOf,
    });
  }

  const played = wins + losses + ties;
  const matchWinPct = played ? (wins + ties / 3) / played : 0;

  const bestOf = [...bestOfByChamp.values()].sort(
    (a, b) => b.count - a.count || a.champion.localeCompare(b.champion)
  );

  const latest = career.filter((r) => r.ranked).at(-1);
  const asOfLabel = latest ? `Through ${shortEventName(latest.event)}, ${monthLabel(latest.event.start_date)}` : "";

  // Headshot: the first merged id the Registry has a real photo for.
  let headshot: string | null = null;
  for (const id of entry.ids) {
    const p = data.players.get(id);
    if (p?.hasHeadshot && !/default-tall/.test(p.headshotTall)) {
      headshot = `${id}.png`;
      break;
    }
  }

  return {
    slug: entry.slug,
    playerIds: entry.ids,
    name: entry.name,
    team: entry.team ?? null,
    teamName: entry.teamName ?? null,
    headshot,
    wins,
    losses,
    ties,
    matchWinPct,
    events: career.length,
    day2s,
    top8s,
    titles,
    bestFinish,
    bestOf,
    results,
    asOfLabel,
  };
}
