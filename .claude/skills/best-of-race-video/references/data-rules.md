# Data rules

Everything comes from Rift Registry's per-event JSON exports through the
shared loader (`src/lib/players/registry.ts`, documented in
`hero-social-card/references/data-rules.md`: sources, tiers, what counts as a
placement, Day 2, the carde.io win-rate convention). This file covers what
the legend side adds and where it departs from the site.

## The race

For every Completed event at Regional Qualifier tier or above, in date
order, the rows whose `legend` matches the configured legend by full name
(`legendKey`: case, punctuation and the "Name - Title" spelling ignored).
The race winner is the lowest-ranked of those rows. `fielded` is how many
rows there were. `won` is rank 1.

**Per legend, not per champion.** riftregistry.com's Best Of races per
champion ("Master Yi"); this pipeline races per legend ("Master Yi, Wuju
Bladesman"), so at the later events the site's top Master Yi can be a Wuju
Master pilot while the card shows the top Bladesman. Deliberate: the card is
one legend's art and one legend's deck. Say so if a user compares the two.

## The totals

Across every pilot who fielded the legend at those events: wins, losses and
ties summed from the records (win rate counts a tie as a third of a win),
distinct pilots, the number of events with at least one pilot, and per
pilot-event counts of Day 2s (≥18 match points), Top 8s and wins.

## The decklists

The event export's `decks.rows`, matched on `player_id`: `sections` of
`main`, `rune_pool` and `sideboard` (card name and quantity), plus
`battlefields` and `champion` (the champion unit's full name, e.g. "Master
Yi, Honed"). Names resolve to art through the deck catalog
(`src/lib/decks/catalog.ts`, Registry + tcgcsv merged, the same one the First
40 pipeline uses) and the scans are vendored to `public/deck-cards/`. A card
the catalog cannot place renders as a named placeholder; the build log
counts `no-art` per list. Battlefield scans arrive in two orientations, so
the build measures each file and tells the slide which to rotate.

A race winner with no decklist in the export produces no carousel slide and
no scene; the log says `deck NONE`.

## The Swiss run

`rounds.pairings_per_round` and `rounds.byes_per_round` from the export.
Each round is a win, loss or draw with an opponent (`winner`/`loser`, or
`player_a`/`player_b` with `result: "draw"`), or a bye. The opponent's legend
comes from that event's standings row, so the dot can carry their portrait;
an opponent with no legend on record shows "?". A round inside the run with
no pairing at all (the older imports lost some) is kept as a grey "?" dot in
its place rather than closed up, so the numbering matches the record.
Rounds after the pilot's last result are the cut they did not reach and are
not drawn.

## The sets

`event.set_format` names the set the event was played in: Houston 2025 is
Origins; Bologna, Las Vegas, Lille and Atlanta are Spiritforged; Sydney,
Vancouver, Utrecht and Hartford are Unleashed; Barcelona, Singapore and Los
Angeles are Vendetta. Each has a plate and a logo in `public/brand/sets/`,
Sam's own art. `SET_PLATES` in `LegendDeck.tsx` lists the sets with assets
and the scrim each plate takes; a set not in it falls back to the arrow plate
and no logo. The Riot PSD masters those were cut from live in
`out/legends/set-backgrounds/`, not in `public/`, on purpose (see gotchas).

## Headshots and portraits

Race rows and deck slides carry the pilot's square headshot
(`public/players/headshots/square/<id>.png`) and the tall deck slide and the
animation carry the full cut-out (`public/players/headshots/<id>.png`), both
vendored from the Registry on build and never overwritten. A pilot without a
Registry photo renders the silhouette; drop a PNG at the path to fix it. The
legend's own portrait and every run opponent's come from the Registry's
256 px set, looked up by full legend name, falling back to the champion only
when a row has no legend.

## Known blanks (Master Yi, Wuju Bladesman, as of 2026-10-12)

- SWAGALISK (Los Angeles winner) has no Registry photo.
- Houston 2025 runs show "?" for most opponents: that event's standings
  carry almost no legends.
- Lost pairings: Houston R12, Bologna R1 and R12, Lille R1, Vancouver R10.

## Known blanks (Irelia, Kennen, Azir, as of 2026-10-12 late)

Built in one batch (`--only` takes a comma list). Every race winner had a
registered list and every card had art.

- Irelia, Blade Dancer: Big Willy Dfoe (Singapore, 39th) and Xeno (Los
  Angeles, 2nd) have no Registry photo. Lost pairings: Bologna R1 and R13,
  Lille R1 and R11, Atlanta R1, Vancouver R10. One RQ win (EDG Rico1997,
  Sydney). No Houston row: the legend first appears at Bologna.
- Kennen, Heart of the Tempest: three events only (Barcelona, Singapore,
  Los Angeles), no blanks, no RQ win.
- Azir, Emperor of the Sands: yellow castor (Sydney, 25th) has no photo.
  Lost pairings: Bologna R1 and R8, Las Vegas R1, Lille R1, Vancouver R10.
  Squirtle is one Registry id (24330) whose per-event tag reads "Squirtle"
  through Utrecht and "MICE Squirtle" from Barcelona; the card prints each
  event's tag as recorded. Rocklho's Las Vegas list is the same 40 as his
  Bologna list, so that scene shows SAME 40 / NOTHING CUT and nothing moves.

## Verifying a race winner

```python
rows = json.load(open("events/RQ-HAR-2026.json"))["results"]["rows"]
yi = sorted((r for r in rows if r.get("rank") and (r.get("legend") or "") == "Master Yi, Wuju Bladesman"), key=lambda r: r["rank"])
print(yi[:3])
```

Run from `riftregistry/Working Files/data` with `py -3 -I`. The first row is
the race winner the card should show.
