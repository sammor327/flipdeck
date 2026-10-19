# Layout

Three surfaces, two sizes. Coordinates are in canvas pixels. Everything is
absolutely positioned; nothing reflows when a career or a list is long,
which is what keeps a card travelling between slots landing in the right
place.

## The race card

The player card's layout (`hero-social-card/references/layout.md`) with the
legend's art in the hero spot and the Best Of race in the timeline.

| Element | 1080×1350 | 1080×1920 (`tall`) |
|---|---|---|
| Timeline rows | y 48 to 840, pitch ≤116, rows sized by finish | y 64 to 1300 |
| Dot | 48 px, the pilot's square headshot, crown on a win | same |
| Row text | placement 56 px (green Top 8, blue Day 2), city 44 px, tag 19 px green | same |
| Hero art | head 210 px tall at `anchor` (default 330, 260) | scaled 1.42× around `anchor` shifted by (+40, +130), so (600, 260) lands at (640, 390) |
| Totals | win rate at (90, 904), record at (410, 1026), 2×2 counts at (683, 905) | all +500 in y |
| Handle | champion in caps, ≤180 px, baseline 1237; title 44 px green, right edge 1029 | +500 in y |
| Glow plate | `foreground.png` full frame | pinned to the bottom 1350 |

`layoutFor(tall, anchor)` in `LegendCard.tsx` is the single switch. The
builder writes `hero.anchor` into the props so the tall layout can rescale
around it; a nudge on the roster entry therefore moves both sizes. (Until
2026-10-12 late the tall anchor was pinned at (640, 390), which only
happened to match Master Yi's nudge; the validation run on Kennen caught it.)

## The decklist slide, 1350 (`LegendDeck.tsx`)

Header: square headshot 140 px, tag ≤60 px, `1ST · RQ HARTFORD · 14-1-1`
in green, the legend's portrait and name top-right. Grid from y 236 with the
fewest columns (4 to 8) whose rows fit 690 px, champion first with a green
inset, big white quantities. Battlefields at 108 px high with no names, rune
glyphs with counts to their right, the sideboard as a 104 px row. The Swiss
run along the bottom at y 1258: one 50 px dot per round (44 past 14
rounds), the opponent's legend portrait inside, ring green W / red L / blue
D / grey bye, a tick between rounds 8 and 9, the round number under each dot
in the result's colour with a dark shadow. The set's plate behind under a
0.45 scrim (0.66 on Spiritforged's cream plate), the set logo right of the
sideboard.

## The decklist slide, 1920 (`LegendDeckTall.tsx`, CORNER)

Sam's pick of three on 2026-10-12. `layoutFor` holds the numbers:

| Element | Position |
|---|---|
| Tag | (40, 44), ≤78 px, WINNER pill after it on a 1st |
| Result line | +10, 30 px green |
| In/out chips | +16, 22 px |
| Set logo | right 40, top 44, 84 px high |
| Rail | y 290, 36 px dots (+14 lit), from x 50 across 980, no city label |
| Grid | from y 360, six columns stepping up to eight so rows fit 690 px |
| Swiss run | y 1110, label at x 40, dots from x 110 across 930 |
| Bottom zone | from y 1200 |
| OUT block | x 40, 580 wide, cards ≤128 wide, ≤2 rows (a big cut shrinks the cards), label at the top |
| Battlefields | under the OUT block +28 (or at y 1200 on the first list), 128 px high, wrap past three |
| Pilot | box x 620, y 1200, 460×720, the full cut-out bottom-aligned, drawn behind the cards |

## The animation (`LegendEvolution.tsx`)

Same constants as the CORNER slide. Intro 100 frames: the tall race card
holds, then pushes up and off over its last 26. Then 150 frames per list.

| Window (frames into the scene) | What moves |
|---|---|
| 0 to 10 | previous header fades; previous Swiss run fades |
| 0 to 14 | previous pilot steps down and out (translate +140, to zero opacity) |
| 0 to 22 | set plate crossfades |
| 6 to 36 (+3 per card) | dropped cards travel from their grid slot to their OUT slot, dim, red edge, OUT pill on arrival; dropped battlefields leave left |
| 10 to 28 | new header rises in |
| 12 to 30 | new Swiss run fades in |
| 14 to 40 | new pilot rises from below the frame |
| 14 to 46 | shared cards and battlefields slide to their new slots; amber count pill pops after |
| 38 (+2.5 per card) for 24 | added cards slide in from x −260 to their slot, green edge, NEW pill pops on arrival |
| 120 to 140 (+2 per card) | the OUT block leaves to the left |

Paint order inside a scene: plates, pilots, glow, headers, rail, runs, OUT
label, shared cards, dropped cards, added cards, battlefields. Shared cards
paint before the travellers so motion is never hidden behind what stays.

The battlefield row's y follows the OUT block's height, which depends on how
many cards that list dropped; shared battlefields therefore slide between
two heights, and the previous row's y is recomputed from the previous pair of
lists.

## What was removed, and why it stays removed

| Removed | Round | Note |
|---|---|---|
| Battlefield names on the deck slide | 8 | two-line names broke the row |
| "N card sideboard" text | 8 | |
| Deck names (carde.io's and the pilots' own) | 8 | |
| W/L letters under the run dots | 9 | replaced by round numbers |
| Dips and fades to black between lists | 11 | cards persist and move instead |
| "List N of M" | 11 | the rail says where you are |
| Battlefield names in the animation | 11 | |
| Letterboxed 1350 race card as the opener | 12 | replaced by the tall layout |
| The pilot's circle in the deck slide header | 13 | the full cut-out in the corner instead |
| The `cards` and `window` tall variants | 14 | CORNER chosen |

Things added on request that should stay: round numbers under the run (9),
the set plate and logo per event (9), rune glyphs with counts (8), the
Swiss run on the deck slide (8) and on the tall slide across the middle (14),
the WINNER pill on a 1st (13), the pilot stepping down before the next rises
(15).

## Fonts

As the player cards: Akzidenz-Grotesk Next, with the condensed italic
approximated by the installed ExtraBold Italic squeezed to 84% (`CND`),
loaded by `src/remotion/players/fonts.ts`. The video renders at six tabs with
a two-minute font budget; see `gotchas.md`.
