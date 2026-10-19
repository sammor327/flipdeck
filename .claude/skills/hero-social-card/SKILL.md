---
name: hero-social-card
description: Build and render TES (Turn'em Sideways) "Hero Social Card" graphics, 1080x1350 Instagram player-profile cards generated from a Riftbound player's Rift Registry career (headshot, timeline of every Regional Qualifier finish with the legend played, Best Of crowns, record, match win rate, events, Day 2s, Top 8s, wins, team). Use this whenever the user asks for a player card, hero card, social card, stat card, career card, player profile graphic, or a carousel of players; whenever they hand over a list of player handles and want graphics; whenever they ask to add, remove or re-render players on the cards, change the card layout, swap a headshot, fix a team name, or fill a missing legend. Trigger even on loose asks like "do one for Alanzq", "cards for the Barcelona top 8", "update NoVeggies' card" or "the timeline looks wrong on Prismaticism". Not for a legend's Best Of race card, its decklist carousel or the deck evolution video (that is best-of-race-video), nor First 40 deck carousels (tes-instagram-carousel-creation), shorts, or video packaging.
---

# Hero Social Card

One Riftbound player becomes one 1080x1350 PNG: their Rift Registry career laid
out on the Turn'em Sideways card Sam designed in Photoshop and refined over six
feedback rounds on 2026-10-12. Seventeen cards shipped that day. This skill
exists so the next batch, or the next tweak, starts from that end state instead
of rediscovering it.

**The job is mostly data plumbing, and the failure modes are silent.** A player
with two Registry ids renders with half a career. A merged account that is really
two people prints someone else's Top 8. A crowded timeline stacks crowns on top
of each other and the render script still exits zero. So: resolve the player
carefully, render, then **look at every PNG you produced** before reporting.

## What you produce

```
out/players/<slug>.png                  one card per roster entry, 1080x1350
out/players-transparent/<slug>.png      the same with no plates, for compositing
```

Deliver the PNGs to the user (SendUserFile, rendered inline) and say which cards
changed. The user reviews the pixels; they cannot see the render log.

## Commands

```bash
npm run players:build                          # props + vendor headshots and legend art, no render
npm run players:render                         # every roster card
npm run players:render -- --only=alanzq,dziden # a subset, by slug
npm run players:transparent                    # alpha set
py -3 -I .claude/skills/hero-social-card/scripts/find_players.py "Prismat" "Collin Kaiser"   # resolve handles
```

Both render commands rebuild first, so a roster or layout edit is always picked
up. Rendering the full set takes a few minutes; `--only` is the fast loop.

## Where everything lives

| Thing | File |
|---|---|
| The roster: who gets a card, their Registry ids, team, spelling, legend fixes | `src/lib/players/roster.ts` |
| Career rules (what counts, Day 2, Best Of, the 1000th cutoff) | `src/lib/players/registry.ts`, `src/lib/players/build.ts` |
| Types the card renders from (no filesystem imports) | `src/lib/players/shape.ts` |
| The card itself, every coordinate from Sam's PSD | `src/remotion/players/PlayerCard.tsx` |
| Italic brand fonts loader | `src/remotion/players/fonts.ts` |
| Build + vendor + render | `scripts/players/profile.ts` |
| Generated props (never edit) | `src/remotion/players/players.generated.ts` |
| Plates, mockup, fonts | `public/brand/players/`, `public/brand/fonts/` |
| Vendored headshots and legend portraits | `public/players/headshots/`, `public/players/legends/` |

The card imports only `shape.ts` and the generated props. Importing the builder
or the registry loader into the composition drags `fs` into the Remotion bundle
and the render dies with an opaque webpack error.

## Adding players

### 1. Resolve the handle to Registry ids

People give you handles loosely: "Prismat" for Prismaticism, "Manland" for
TheManLand, "Rossum" for AwesumRosum, a real name, a tag with or without its team
prefix. Run the finder with every spelling you can think of:

```bash
py -3 -I .claude/skills/hero-social-card/scripts/find_players.py "Rossum" "Rosum" "Jon Rosum"
```

It searches tags and real names across `players.json`, lists each candidate with
their RQ events, best finish and headshot, offers near misses for a misspelling,
and for every candidate with a career looks across the whole player list for
other ids with the same real name or an identical headshot file. Pick by career:
the account with the RQ history is the one the user means, not the one-event
namesake. The `legend` field on a `players.json` entry is a profile-level
"most recent legend", not a per-event one; it never fills a blank row.

**Expect duplicate ids.** The Registry mints a new id when an event import can't
match a registration. Talion is two ids (the Houston 2025 import), Collin Kaiser
is three ("CTCG Collin K", "Argan", "JuggernaughtCTCG"). The site does not merge
them; the card should, or the career comes out short. Merge when the real name
matches **and** something else corroborates it: the same headshot file (the
finder hashes them), a no-show duplicate at an event the other id played, a team
tag in the other handle. Merging on a real name alone is how you print a
stranger's Top 8. Put every id in the entry's `ids` and say in the recap what you
merged and on what evidence.

### 2. Write the roster entry

Read `roster.ts` with the Read tool before editing it (the Edit tool insists),
and confirm your change by re-reading or grepping: `src/lib/players/` is
untracked in this checkout, so `git diff` shows nothing for it.

```ts
{ slug: "collin-kaiser", ids: [152775, 224028, 232818], name: "Collin Kaiser", team: "CTCG", teamName: TEAM_NAMES.CTCG },
```

- **`name`** is what prints along the bottom, in caps. Use the Registry handle
  minus its team prefix unless the user typed something else deliberately (Sam
  wrote "DSG Sehnbon" for a player the Registry has as plain "Sehnbon", and
  "Collin Kaiser" in full). Follow the user's spelling; note the difference.
- **`teamName`** prints under the handle in green. Known codes live in
  `TEAM_NAMES`: Mice = Micelion, CTCG = Challenger TCG, TSS = Team Secret Sauce,
  DSG = Disguised, ASC = Aspirant's Climb (the last one is not confirmed by Sam).
  An unknown code prints as itself (Rocklho's "NRW") and goes in the recap as a
  question. Never invent an expansion.
- **`legends`** fills a timeline dot the Registry left blank, keyed by event id.
  Some early results carry no legend in either the standings row or the decklist
  section (Alanzq's Bologna win, several Houston 2025 rows). Those draw a plain
  green dot and cannot earn a crown until the user supplies the legend. List the
  blanks in the recap so they can.

### 3. Render and look

```bash
npm run players:render -- --only=collin-kaiser
```

The build log prints every counted row per player with its rank, record, legend,
Day 2 flag and Best Of flag. Read it: a missing event or an unexpected legend
shows up here before it shows up on a card. Then open the PNG and check:

- the handle fits on one line and the team name sits under its right end;
- crowns do not touch each other (crowded careers shrink them, down to 44px);
- no city label runs into its dot on the right edge ("LOS ANGELES" at a Top 8
  size is the usual offender);
- Top 8 placements are green, other Day 2 finishes blue, the rest white;
- the headshot is a real photo, not the grey silhouette.

### 4. Headshots the Registry lacks

The build vendors `public/players/headshots/<id>.png` from the Registry's tall
cut-outs (700x1080, transparent, white keyline). A player without one renders
the silhouette at half opacity. The fix is a drop-in: put a 700x1080 PNG at that
path and rebuild. The build never overwrites a file that exists, so a hand-placed
photo survives every rebuild. Say who is on the silhouette in the recap.

## The legend version

The same card for a legend (its art as the hero, the Best Of race down the
side), the race winners' decklist carousel and the evolution animation are a
separate skill, `best-of-race-video`, with their own roster
(`src/lib/players/legend-roster.ts`), builder and `legendcard:*` commands.
They share this skill's Registry loader, card primitives and slim bundler, so
a change to `registry.ts`, `PlayerCard.tsx` exports or `scripts/players/
bundle.ts` touches both; check the other skill's references before changing
those.

## Changing the layout

Every coordinate in `PlayerCard.tsx` was read off Sam's PSD with `ag-psd`
(`references/layout.md` has the table and the dump recipe). The layout also
encodes six rounds of his feedback, each of which reversed something that looked
reasonable: no logo, no Registry credit, no stat boxes, no ×N on crowns, no
personal-ranking block. `references/layout.md` lists what was removed and why.
Read it before "improving" the card, so a reviewer's deliberate choice is not
reintroduced as a fix.

Two rules that are not style preferences:

- **No em dashes anywhere that renders.** House style. The generated props are
  scanned by `src/lib/decks/house-style.test.ts`; keep it passing.
- **A card never disagrees with itself.** Finishes past 1000th are dropped before
  anything derives, so the dots, the Events count, the record and the win rate
  move together. If a user wants a row hidden, hide it at the data layer, not in
  the renderer.

## The numbers

They are a port of Rift Registry's own career derivation, so every figure can be
checked against riftregistry.com. `references/data-rules.md` has the rules and
the reasoning; the short version:

- Regional Qualifier tier and above only. Showdowns do not count, even a 2nd.
- Events counts registrations; a no-show still attended.
- Day 2 = 18 or more match points. Top 8 = rank 8 or better. Wins = 1st place.
- Best Of = top-ranked pilot on that champion at that event, across the whole
  field. One crown per event, no counts (you cannot win a legend twice at once).
- Match win rate counts a tie as a third of a win, carde.io's convention.
- Finishes worse than 1000th are removed entirely (Sam, 2026-10-12).

## Delivering

Send the changed PNGs inline and write a short recap: who was added, which ids
were merged and why, who is on the silhouette, which team codes and legends are
unconfirmed, and what the user needs to supply. Keep team-code and legend gaps
as questions for the user, never as guesses on the card.

Once the PNGs are verified, run `npm run remotion:cleanup` before the recap.
It deletes Remotion's leftovers in `%TEMP%` (frame folders, asset downloads,
slim bundles a killed run stranded, headless Chrome profiles) and never
touches the repo or an output folder. While another render is still running
it only takes items over 24 hours old. The hourly Windows task `FlipDeck
Remotion Temp Sweep` deletes anything over 24 hours old regardless, so a
crashed run still gets cleared.

## Reference files

- `references/layout.md`: card anatomy, PSD coordinates, the feedback history
  with the reasoning behind each removal, fonts.
- `references/data-rules.md`: the Registry career rules, where the data comes
  from, the known gaps, the duplicate-id cases.
- `references/gotchas.md`: the things that cost a render cycle this session,
  from heredocs that will not parse to crowns that stack.

## Remotion reference (community skill: remotion-best-practices)
Before changing or adding Remotion compositions, load `remotion-best-practices` for current API, timing, caption, and render guidance. Our pipeline rules in this skill and its references win on any conflict.
