# BB meta breakdown: Rift Registry data pull (2026-10-17)

Data: Rift Registry (riftregistry.com). Pulled live from `https://riftregistry.com/data/events/*.json` on 2026-10-17 (live `_index.json` generated 2026-10-13). The local checkout (`riftregistry/Working Files/data/events/`) is byte-identical in results, decks and rounds for every event; only the live index has a newer Houston stamp. Nothing in the riftregistry repo was edited.

Files in this folder:
- `bb-stats.json`: all computed stats (start with the `charts` block for mockups).
- `analyze.py`: rebuilds `bb-stats.json` from `raw/` (`py -I analyze.py raw bb-stats.json`, about 5 s).
- `raw/`: the downloaded JSON (29 event files, cards.json, players.json, legends index, site exports).

## 1. What data exists

Per-event file (`_format`, `event`, `results`, `decks`, `rounds`):
- `event`: id, name, city, country, start/end date, `set_format`, total_players, prize_pool, status, provenance tier.
- `results.rows`: final rank, player_id, tag, name, record W-L-D (Swiss plus top cut), match points, MW%/OMW%/GW%/OGW%, legend, deck_name.
- `decks.rows`: legend, chosen champion, domains, 3 battlefields, sections `main` (39 cards; champion is separate, so 40 total), `sideboard` (10), `rune_pool` (12).
- `rounds`: every Swiss and top-cut pairing per round (winner/loser or draw, by player_id), byes per round, per-player standings track after every round.
- `cards.json` (1,079 cards): name, id, type, domains, energy, might, power, text, thumb URL (`riftregistry.com/data/cards/thumb/<id>.webp`) and full art (`art.riftregistry.com/full/<id>.webp`).
- `players.json`: headshot URLs (`photo.riftregistry.com`), `hasHeadshot`. Legend portrait art: `riftregistry.com/data/legends/<slug>.webp`.

Coverage, Vendetta-format events plus everything after 2026-09-01:

| Event | Date | Players | Decklists | Swiss | Top cut | Pairings |
|---|---|---|---|---|---|---|
| Showdown Murcia | 10-03 | 767 | 705 (92%) | 11 | Top 8 | 2,501 |
| LA Regional Rebound (side) | 09-27 | 960 | 797 (83%) | 6 | none | 2,047 |
| RQ Los Angeles | 09-26 | 2,179 | 1,977 (91%) | 13 | Top 8 | 6,782 |
| LA Pre-Regional Challenge (side) | 09-25 | 2,031 | 1,964 (97%) | 5 | none | 4,552 |
| Showdown Houston | 09-19 | 603 | 556 (92%) | 10 | Top 16 | 2,168 |
| Showdown Baltimore (SCG CON) | 09-12 | 949 | 909 (96%) | 11 | Top 8 | 3,171 |
| Showdown Lucca | 09-12 | 600 | 562 (94%) | 10 | Top 8 | 1,951 |
| RQ Singapore | 09-05 | 2,065 | 1,903 (92%) | 13 | Top 8 | 6,790 |
| RQ Barcelona | 08-22 | 2,230 | 2,133 (96%) | 13 | Top 8 | 7,462 |
| Showdown Milwaukee | 08-22 | 711 | 687 (97%) | 11 | Top 8 | 2,783 |
| Gen.G LA Showdown | 08-15 | 129 | 128 | 7 | Top 8 | 419 |
| Showdown Germany | 08-15 | 627 | 606 | 10 | Top 8 | 2,550 |
| Showdown Auckland | 08-14 | 302 | 300 | 12 | Top 8 | 1,078 |
| Showdown Ottawa (F2F) | 08-08 | 599 | 582 | 11 | Top 8 | 2,078 |

- Upcoming, no data yet (Radiance format): Showdown Sacramento 10-23, Showdown Orlando 10-30, RC Europe 11-06, RC North America 12-11. No events are live (`live/index.json` is empty).
- Every completed event has full decklists AND full pairings, so legend win rates and a legend-vs-legend matchup matrix ARE available. What is missing: game-by-game scores per match (only W/L/D per match; GW% exists only as a per-player standings number), and any sideboarding or play/draw info.
- Format split: Vendetta runs 2026-08-08 to 10-03. Riot's ban (Stacked Deck and Ekko, Recurrent, effective 09-18) splits it: the "last 30 days" window (09-17 to 10-17) is exactly the post-ban meta.

Data-quality notes:
- Round 1 at RQs is partial: RQ LA records 355 round-1 matches plus 1,414 "byes", RQ Singapore 696 plus 651, RQ Barcelona 472 plus 1,279. Showdown Milwaukee has 0 round-1 matches. Win rates simply have a smaller sample; standings are unaffected.
- About 8% of RQ LA players (202 of 2,179) have no registered list (mostly no-shows or early drops); they are excluded from shares and win rates.
- Source `city`/`country` is wrong or blank on several events (RQ Singapore and RQ Barcelona say "US"; most Showdowns have no city). `bb-stats.json` uses a cleaned mapping. Showdown Germany's city is unknown.
- Two decklist names don't resolve to the catalog: "Tentacle" (3 lists) and "Baron Pit" (2). They're ignored.
- The site's own `legend-conversion-latest.json` (RQ LA) reports Day2Decks at about 99% of Day1Decks for every legend (Irelia 193 of 194), but only 371 of 1,976 lists reached RQ LA's day 2. That export looks broken and is worth a look; my day-2 numbers come from the pairings. `top-cards-latest.json` still points at RQ LA, not Murcia. Its counts match mine to within 1 deck (Defy 768 here vs 768 there).

Definitions: see `meta.definitions` in the JSON. In short: field share = share of registered lists. Conversion = top-N seat share divided by field share (1.0 is par). Win rate = Swiss only, mirrors and unknown opponents excluded, draws left out of W/(W+L). Main deck = the 39 listed cards plus the champion. Core cards are in 80%+ of a legend's lists; flex cards are in 10-50%.

## 2. Headline numbers, newest events

Featured = the 3 newest events with a top cut. The two LA side events (09-25, 09-27) are newer than Houston but have no top cut, so they're covered separately below.

**Showdown Murcia (2026-10-03), 767 players, 705 lists, top 8**
- Winner: Javier Dominguez (Javier D), Kennen, 12-1-1. Finalist: Sebastian Bazelmans (X2Y1 Zotta), Rengar, 12-1-1.
- Top 8 by legend: Irelia 4, Kennen 1, Rengar 1, Fiora 1, LeBlanc 1.
- Field: Irelia 7.66%, LeBlanc 7.38%, Kennen 5.67%, Jayce 5.67%, Akali 5.39%, Rengar 5.25%.
- Swiss win rate: Kennen 60.6% (n=253), Irelia 56.9% (n=367), Ornn 56.0%, Rengar 55.3%.

**RQ Los Angeles (2026-09-26), 2,179 players, 1,976 lists, top 8**
- Winner: Kyle Belaiche (DSG Prismaticism), Rengar, 14-0-2. Finalist: Joshua Kim (Xeno), Irelia, 13-1-2.
- Top 8: Azir 2 (both top 4), Irelia 2, Rengar, Master Yi (Wuju Bladesman), Akali, Ornn.
- Field: Irelia 9.82%, Kennen 8.40%, Jayce 7.89%, LeBlanc 7.59%, Rengar 4.66%, Akali 4.20%.
- Swiss win rate: Kennen 59.4% (n=1,158), Irelia 55.4%, Kha'Zix 54.5%, Ornn 53.8%.

**Showdown Houston (2026-09-19), 603 players, 556 lists, top 16**
- Winner: Tristan Panarelli (MERC gyatarina), LeBlanc, 12-0-2. Finalist: Sand Bird, Azir, 12-2-0.
- Top 8: LeBlanc 2, Azir, Jayce, Fiora, Akali, Kennen, Irelia (7 different legends).
- Field: Irelia 6.83%, LeBlanc 6.12%, Jayce, Kennen and Rengar 4.86% each.

**Last 30 days (Houston + RQ LA + Murcia: 3,237 lists, 24 top-8 seats, 11,451 pairings)**
- Field: Irelia 8.84%, LeBlanc 7.29%, Kennen 7.20%, Jayce 6.89%, Rengar 4.82%, Akali 4.54%, Vex 4.20%, Azir 3.89%, Rek'Sai 3.89%.
- Top-8 seats: Irelia 7, LeBlanc 3, Azir 3, Kennen 2, Rengar 2, Akali 2, Fiora 2. Titles: Rengar, LeBlanc and Kennen, one each.
- Swiss win rate (300+ matches): Kennen 58.7%, Irelia 56.3%, Rengar 54.3%, Ornn 54.1%, Vex 53.3%. Bottom: Nasus 47.3%, Lucian 47.9%, Lillia 49.2%, Akali 49.4%.
- Most-played cards (main): Defy 39.0%, Discipline 36.0%, Star-Crossed 31.8%, Tideturner 27.2%, Gust 26.1%. Top sideboard card: Salvage, 30.7%.
- Battlefields: Star Spring 21.4%, Sigil of the Storm 18.9%, Seat of Power 18.1%, Forbidding Waste 17.2%.
- With the two LA side events added (5,997 lists): Irelia 9.94%, Jayce 8.49%, Kennen 8.30%, LeBlanc 8.15%. Jayce was the #2 deck at the Pre-Regional (218 of 1,963).

## 3. Story stats for the host (exact numbers)

1. **Kennen was the Vendetta boss: 29 of 96 top-8 seats** across the 12 Vendetta events with a top cut (30.2%), from 9.7% of the field. That's 3.1x par, with 16 top-4 seats and 8 finals seats.
2. **But Kennen won just 2 of those 12 titles.** Kennen reached 7 finals and was 1-5 against other legends there. The other title was a Kennen mirror final in Auckland. Rengar beat Kennen in 2 finals; Azir, Ornn and Akali beat it in one each.
3. **Best deck in Swiss, ban or no ban:** Kennen's Swiss win rate was 59.1% over 7,065 Vendetta matches, the highest of any legend. Pre-ban it was 59.1% (n=4,456); post-ban it's 58.7% (n=1,576).
4. **The ban gutted the field share, not the deck.** Stacked Deck was in 2,111 of 6,189 lists (34.1%) in the 30 days before the ban, including 99.7% of Kennen lists. Since then: zero. Kennen fell from 11.3% to 7.2% of the field and from 13 of 40 top-8 seats to 2 of 24.
5. **Kennen rebuilt itself:** Nocturne, Horrifying went from 97% of Kennen lists to 6%. Ezreal, Prodigy (3% to 84%) and Tornado Warrior (8% to 84%) replaced it.
6. **RQ LA, Kennen's strange weekend:** 166 pilots, 63 made day 2 (38.0%, best of any legend with 50+ pilots; the field rate was 18.8%), 7 finished top 32, and none made the top 8.
7. **Jayce vs Kennen is a blowout:** Kennen beat Jayce 99-13 (88.4%) in the last 30 days, and 245-62 (79.8%) across Vendetta.
8. **Jayce is popular and doesn't convert:** it was the #3 deck at RQ LA (156 pilots, 7.89%) and put zero players in the top 32. Across Vendetta it took 1 top-8 seat out of 96 from 4.2% of the field (Antyn Vejil, top 4 in Houston).
9. **Irelia owns the post-ban era, without a trophy:** 7 of 24 top-8 seats in the last 30 days from 8.8% of the field. That includes 4 of 8 at Murcia from 7.7% of the field. Its Swiss win rate rose from 51.3% pre-ban to 56.3%, but its post-ban finals record is 0-1.
10. **Rengar is the closer:** 4 titles in 12 Vendetta events (Ottawa, Gen.G LA, Milwaukee, RQ LA) from 5.0% of the field, and a 4-1 finals record. In the last 30 days, 143 of 156 Rengar lists (91.7%) ran the exact same three battlefields: Emperor's Dais, Seat of Power, Star Spring.
11. **Kyle Belaiche (DSG Prismaticism) is the Rengar guy:** 2 titles (Showdown Ottawa, RQ LA), top 8 at RQ Barcelona and 11th at RQ Singapore, all on Rengar. He went 14-0-2 at RQ LA.
12. **Pedro Bañeres (MICE Squirtle) and Azir:** 3rd at RQ Barcelona, 10th at RQ Singapore, 3rd at RQ LA. At RQ LA, Azir was 4.0% of the field and took 2 of the 4 semifinal seats.
13. **LeBlanc's climb:** 1.6% of the field at Ottawa (08-08), 7.6% at RQ LA, 7.4% at Murcia. It won Houston (Tristan Panarelli, 12-0-2), but its 150 RQ LA pilots produced 0 top-8s and 1 top-32. Vex is the reason to fear it: Vex beat LeBlanc 49-17 (74.2%) in the last 30 days.
14. **Eight different legends won the 12 Vendetta events:** Rengar 4, Kennen 2, and one each for Azir, Ornn, Akali, Lux, Irelia and LeBlanc. Lux won SCG CON Baltimore from 0.11% of that field (1 of 908 lists: Jason Ye, 12-0-2).
15. **Defy is the most-played card in the game right now:** 1,262 of the 3,237 lists in the last 30 days (39.0%) play it, averaging 2.92 copies. Jayce is the odd deck out: 4.2 units per 40, with Elder Dragon (12 energy) in 99% of lists.

## 4. Where things live in `bb-stats.json`

- `charts`: flat mockup arrays: `legendShareLatest` (Murcia), `legendShareLast30`, `fieldShareTrendLast6` (6 events, with a ban marker after Lucca), `top8SeatsLast6`, `top8SeatsVendettaSeason`, `swissWinRateLast30`, `topCardsLast30`, `battlefieldsLast30`, `winnersVendettaSeason`.
- `events`: all 14 Vendetta events with id, name, short name, date, city, country, kind (rq/showdown/side), players, lists, Swiss rounds, top cut, day-2 count, and winner/finalist (tag, name, record, legend, headshot, legend art).
- `coverage`: every event file, including older formats and upcoming events.
- `legends`: legend name to card id, domains, card image, full art and portrait art.
- `legendShare.byEvent / last30 / last30InclSideEvents / prior30 / vendettaSeason`: count, %, top8/16/32 seats and conversion, day-2 rate and conversion, wins, finals, best finish.
- `topcut[eventId]`: top 8 (top 16 for Houston) with finish, record, legend, headshot.
- `conversion`: the same numbers sorted for a conversion chart.
- `winrates` and `matchups` (`last30`, `prior30`, `vendettaSeason`, plus `byEvent` for events since 09-01): W-L-D, win rate, Wilson 95% interval, and NxN grids with n per cell.
- `cards.byEvent / last30 / prior30`: `top25`, `table` (every card at 1%+), `sideboardTop15`. `cards.legendCoreFlex` covers core, flex, top sideboard cards and champion split per top-10 legend. `cards.spikes` has risers, fallers and new cards for each event vs the previous one, last 30 vs prior 30, and within-legend shifts.
- `battlefields`, `runes`, `deckStats`: per event and last 30, per top-10 legend. Includes battlefield top picks and common trios, rune averages and splits, units/spells/gear per deck, curve buckets 0-7+, and average energy.
- `trends.last6` and `trends.vendettaSeason`: per-legend field % per event (line chart), top-8 seats per event, totals, top 4, finals and wins.
- `players`: repeat top-8 and repeat top-32 players across Vendetta, and the top cut per event.
- `decklists[eventId].winner/finalist`: full 40 + 10 + runes + battlefields for every Vendetta top-cut event.
