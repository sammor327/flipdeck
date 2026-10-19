# Data rules

Everything on a card comes from Rift Registry's per-event JSON exports, reduced
with a port of the site's own `careerSummary` (Feature #132 in
`riftregistry/Working Files/scripts/src/bundle/01-data.js`). The point of the
port is that any figure on a card can be checked against the site's Top Players
board; when they disagree, the card is wrong.

## Where the data comes from

`src/lib/players/registry.ts` reads, in order:

1. the sibling checkout, `../riftregistry/Working Files/data` (override with
   `RIFT_REGISTRY_LOCAL`): `events/_index.json`, then every `events/<ID>.json`,
   `players.json`, `legends/index.json`, `headshots/tall/*.png`;
2. the live site, `https://riftregistry.com/data/...` (override with
   `RIFT_REGISTRY_URL`), for any file the checkout lacks. Send a User-Agent;
   the site is open but polite about it.

The per-event export is the documented public format (`events/_README.md`):
`event` (id, name, city, dates, status, provenance.tier), `results.rows` (one
per pilot: player_id, tag, rank, record, match_points, legend, status),
`decks.rows` (registered decklists with their legend). The older RQ exports
have no `provenance` block at all; tier then comes from the id prefix (`RQ-`,
`RC-`, `SHOWDOWN-`, `PRC-`...).

## What counts

| Rule | Why |
|---|---|
| Only events at Regional Qualifier tier or above (`tierRank >= 3`) | The site's broadcast floor. Showdown Series sits at rank 2, so Gonkra's 2nd at Showdown Germany and Sinzari's Top 8 at Ottawa are not on their cards. Changeable with `minTierRank`, but say so. |
| A rank is a placement only when the event is `Completed` | A live standing is not a finish. |
| Events counts registrations | A no-show row still attended, per the site. After merging ids, one event is one event. |
| Day 2 = match points ≥ 18 | The site's `DAY2_CUT_MP`; 6-2 after the eight Day 1 rounds. Match points derive from the record (3W + T) when the export lacks them. |
| Top 8 = rank ≤ 8; Wins = rank 1 | |
| Best Of = lowest rank on that champion at that event, across every row of the event | The site's `bestOfMap`. Champion is the legend name before the comma (or " - "); rows with no legend fall back to a substring match on the deck name in the site's seed order ("Master Yi" before "Yi"). |
| Match win rate = (W + T/3) / (W + L + T) | carde.io's convention, which the Registry's per-event `match_win_pct` already uses. |
| Finishes worse than 1000th are dropped before any derivation (`MAX_RANK`) | Sam, 2026-10-12. Dots, Events, record and win rate move together so the card never disagrees with itself. The dropped events' records were losing ones, so those win rates rose slightly; if the user wants the honest totals with the row hidden, that is a renderer change, not a data one. |

## Merging ids

Two merged ids at the same event collapse to the better-ranked row (Talion at
Houston 2025: a 0-0-0 no-show under one id, 22nd at 8-2-1 under the other).
Cases on file:

- **Talion** 202037 + 205809, both "Fu Yu", Houston 2025 minted the second.
- **Collin Kaiser** 152775 (CTCG Collin K) + 224028 (Argan: Bologna 49th, Las
  Vegas 3rd, a Lille no-show) + 232818 (JuggernaughtCTCG, Las Vegas no-show).
  152775 and 224028 share a byte-identical headshot file.

`find_players.py` surfaces both signals: shared real names and shared headshot
hashes. The site merges only through `manual_overrides.json`
(`player_merges`), which was empty for every player on the roster.

## Fields that look like fills but are not

`players.json` carries a `legend` per player ("Ghosterdriver": "Zed, Master of
Shadows"). It is the profile's most recent legend, not a per-event record, and
the build ignores it on purpose: filling a blank Bologna row with it would
attribute a 4th place to a deck the pilot may not have played until months
later. Blank rows stay blank until a `legends` override names the event.

The Registry's own `manual_overrides.json` has a `_known_gaps_pending_research`
list; when a blank row is on it ("needs manual lookup from Bologna VOD"), the
site maintainers know, and the answer is a VOD, not a guess.

## Known blanks

Rows where the Registry has no legend in the standings row **or** the decklist
section, so the dot is plain and no crown is possible until a `legends`
override is supplied on the roster entry:

- Alanzq: Houston 2025 (5th), Bologna (1st), Las Vegas (8th)
- Collin Kaiser: Houston 2025
- AwesumRosum: Houston 2025 (dropped anyway, 1088th)
- Sehnbon: Houston 2025
- Rocklho: Sydney (dropped anyway, 1199th)

Headshots missing on the Registry (silhouette rendered): Gonkra (111729),
Sehnbon (179207). Drop a 700x1080 PNG at `public/players/headshots/<id>.png`.

Team codes: Mice = Micelion, CTCG = Challenger TCG, TSS = Team Secret Sauce,
DSG = Disguised (all from Sam). ASC = Aspirant's Climb is from an earlier
packaging session and unconfirmed. NRW is unknown.

## Verifying a Best Of

When a crown looks surprising, check it against the standings directly:

```python
rows = json.load(open("events/RQ-BOL-2026.json"))["results"]["rows"]
sivir = sorted((r for r in rows if r.get("rank") and (r.get("legend") or "").split(",")[0] == "Sivir"), key=lambda r: r["rank"])
print(sivir[:3])   # the first row should be our pilot
```

Every crown on the first batch was verified this way before shipping.
