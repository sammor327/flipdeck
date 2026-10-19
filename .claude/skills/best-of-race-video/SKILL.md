---
name: best-of-race-video
description: Build and render the TES (Turn'em Sideways) Best Of race set for one Riftbound legend from Rift Registry data, stills and video. The race card (the legend's art as the hero, and down the side the top-placed pilot on that legend at every Regional Qualifier, with their headshot, crowned when they won; 1080x1350 and 1080x1920), the decklist carousel (one slide per race winner with their registered list, battlefields, runes, sideboard, Swiss run, set plate and logo, the pilot's cut-out), and the evolution animation (a 1080x1920 MP4 that opens on the race card and flows list to list with no cuts, showing which cards came in, went out, or changed count). Use this whenever the user names a legend and wants its race, its winners' decklists, a "how the deck changed" / list history / deck evolution video or animation, the Wuju Bladesman video, "the Kennen version", a new legend added, or any of these re-rendered or re-laid out. Not for player profile cards (that is hero-social-card), First 40 deck carousels, shorts, or video packaging.
---

# Best Of Race Video

One legend becomes three things: a race card still, a decklist carousel,
and a one-minute animation of how its winning list changed across the
Regional Qualifier circuit. All three come from Rift Registry's per-event
exports and share one build. Written from the Master Yi, Wuju Bladesman
pilot (2026-10-12), which went through fifteen rounds of Sam's feedback
before it settled; the current state is below, the history is in
`references/layout.md` so nothing he removed comes back as an improvement.

**The expensive mistakes are silent and visual.** A crown on the wrong
printing of a legend. A render that eats the whole drive. A transition where
two pilots' faces overlap. So: build, render check frames, **look at them**,
then render the video. The video takes three minutes; a frame takes twenty
seconds.

This is the sibling of `hero-social-card`, the player cards. They share the
Registry loader (`src/lib/players/registry.ts`), the card primitives exported
from `PlayerCard.tsx`, the slim bundler (`scripts/players/bundle.ts`) and the
brand assets. Read that skill's `references/data-rules.md` for the career
rules both inherit; this one only notes where the legend side differs.

## What you produce

```
out/legends/<slug>/00-card.png          race card, 1080x1350
out/legends/<slug>/00-card-tall.png     race card, 1080x1920 (the video's opener)
out/legends/<slug>/NN-<event>.png       decklist carousel, one per race winner, 1350
out/legends/<slug>/samples/corner-<event>.jpg   the tall (1920) deck slide
out/legends/<slug>/evolution.mp4        the animation, 1080x1920, 30fps
out/legends/<slug>/evo-NNNN.png         check frames of the animation
```

Deliver the PNGs and the MP4 to the user (SendUserFile, rendered inline)
with a short recap of anything the data could not supply.

## Commands

```bash
npm run legendcard:build -- --only=<slug>                     # props + vendor art, headshots, portraits; no render
npm run legendcard:render -- --only=<slug> --card-only        # the two race card stills
npm run legendcard:render -- --only=<slug>                    # race cards + the 1350 carousel
npm run legendcard:build -- --only=<slug> --samples=har,bol   # tall deck slides as JPEG, events by substring
npm run legendcard:build -- --only=<slug> --frames=160,262,300  # check frames of the animation
npm run legendcard:video -- --only=<slug>                     # evolution.mp4
```

Every command rebuilds first, so a roster or layout edit is always picked
up. `--only` takes the legend's slug from `legend-roster.ts`. The video
render is the only slow one; run it in the background and verify frames
first.

## Where everything lives

| Thing | File |
|---|---|
| Which legends, their art file and head anchor | `src/lib/players/legend-roster.ts` |
| Builder: race, totals, decklists, runs, sets, hero placement | `src/lib/players/legend.ts` |
| Types the compositions render from (no `fs`) | `src/lib/players/legend-shape.ts` |
| Race card, 1350 and tall layouts | `src/remotion/players/LegendCard.tsx` |
| Decklist slide, 1350 | `src/remotion/players/LegendDeck.tsx` (also exports `Run`, `SET_PLATES`) |
| Decklist slide, 1920 CORNER layout | `src/remotion/players/LegendDeckTall.tsx` |
| The animation | `src/remotion/players/LegendEvolution.tsx` |
| Build, vendor, render, samples, frames, video | `scripts/players/legend.ts` |
| Slim Remotion bundle (shared with player cards) | `scripts/players/bundle.ts` |
| Generated props (never edit) | `src/remotion/players/legends.generated.ts` |
| Set plates and logos | `public/brand/sets/{background,logo}-<set>.png` |
| Legend full-body art | `public/legends/` |
| Vendored headshots (square and full) and legend portraits | `public/players/headshots/`, `public/players/legends/` |
| Vendored card scans | `public/deck-cards/` |

The compositions import only `legend-shape.ts`, the generated props and
other compositions. Importing the builder or the Registry loader into
anything under `src/remotion/` drags `fs` into the bundle and the render
dies with an opaque webpack error.

## Adding a legend

### 1. The roster entry

```ts
{
  slug: "master-yi-wuju-bladesman",
  legend: "Master Yi, Wuju Bladesman",
  hero: { file: "MasterYi.png", focal: { cx: 0.47, cy: 0.44, head: 0.075 }, anchor: { x: 600, y: 260 } },
},
```

- **`legend`** is the Registry's full name, exactly. The race is per legend,
  not per champion: "Master Yi, Wuju Bladesman" and "Master Yi, Wuju Master"
  race apart, and so do their portraits. This is the one place the legend
  pipeline deliberately departs from riftregistry.com, whose Best Of is per
  champion; the card is about one legend's art and one legend's deck.
- **`hero.file`** is a full-body cut-out in `public/legends/`. Files are
  named per champion. When a champion has more than one file or more than
  one legend (Master Yi: `MasterYi.png` is Wuju Bladesman, `MasterYi (2).png`
  is Wuju Master), tell them apart against the Registry's 500x500 crops in
  `<riftregistry>/Legend Art/Legends Cropped Examples/`; that folder holds
  only about forty legends, so for the rest the check is simply that the
  Registry's `legends/index.json` lists one legend for the champion and
  `public/legends/` holds one file. `<riftregistry>` is the sibling checkout,
  `C:\Users\sammo\source\repos\sammor327\riftregistry`.
- **`hero.focal`** is the head anchor from `<riftregistry>/Legend Art/
  _pipeline/focal_points.json`, keyed by the file's stem (without `.png`):
  head centre as a fraction of the image, head height as a fraction of its
  height. The builder scales the art so the head is 210 px tall and lands on
  `anchor` (default x 330, y 260, where a player's face sits on the player
  cards); the tall card uses the same anchor shifted by (+40, +130), so one
  nudge moves both sizes. Both legends so far needed `anchor.x: 600` to keep
  the head clear of the left edge, because their focal `cx` is high (the head
  sits at the art's right). Pre-judge it before rendering: the art's left
  edge lands at `anchor.x - cx * imgW * 210 / (head * imgH)`, and anything
  much below -250 pushes the face off the card. To look at the art first,
  Read the PNG, or downscale a huge one with
  `node_modules/ffmpeg-static/ffmpeg.exe -i public/legends/X.png -vf scale=800:-1 /tmp/x.png`
  (PIL is not installed).

### 2. Build and read the log

```bash
npm run legendcard:build -- --only=<slug>
```

The log prints every Regional Qualifier with the race winner, their record,
whether they have a photo, how many pilots fielded the legend (every
registration, rank-less rows included; the verify snippet in data-rules.md
counts ranked rows, so expect it one or two lower), whether a decklist was
found, and the Swiss run as letters (`BWWWLWWWWWWWDWWW`). Read it before
rendering: a `NO PHOTO`, a `deck NONE`, or a `U` in a run is something the
recap has to mention, and a race winner you do not expect is worth checking
against the standings (`references/data-rules.md`).

`--only` writes only that legend into `legends.generated.ts`; the other
legends return on the next build that includes them. Harmless, because
every command rebuilds, but do not read the generated file as the roster.

### 3. Render the stills, then frames, then the video

```bash
npm run legendcard:render -- --only=<slug> --card-only
npm run legendcard:build -- --only=<slug> --frames=60,160,262,282,300,392
npm run legendcard:video -- --only=<slug>
```

Open the stills and the frames. On the race card: the head sits where a
player's would, the rows do not collide, the crown is on the right pilot.
On the frames: 60 is the opener, 160 the first list settled, 262 to 300 the
first handoff (old pilot gone before the new one rises, dropped cards
travelling into OUT, arrivals coming in from the left), 392 the OUT block
leaving. Frame numbers are intro (100) + list index × 150 + offset.

## The three pieces, briefly

**The race card.** The legend's art as the hero, the Best Of race down the
right edge (placement, city, pilot tag, their square headshot in the dot, a
crown when they won the event; Top 8 placements green, other Day 2 finishes
blue), the legend's totals across every pilot who fielded it (match win
rate, record, PILOTS in the EVENTS slot, Day 2s, Top 8s, wins), the champion
name along the bottom with the title in green. The tall layout rescales the
same card for 1920 around the head anchor. Geometry in `references/layout.md`.

**The decklist carousel.** One slide per race winner: their registered list
as a scan grid with quantities, champion first, the three battlefields (art
only, no names), the rune glyphs with counts, the sideboard as a small row,
the Swiss run along the bottom, the set the event was played in as the plate
and the logo. The tall slide is the CORNER composition Sam chose: bigger top
bar, bigger cards, the pilot's full cut-out bottom-right. No deck names, no
sideboard count, no "list N of M".

**The animation.** Opens on the tall race card, which pushes up and away.
Then one 150-frame scene per race winner in event order with no cuts and no
fades to black: cards both lists share slide to their new slot (a changed
quantity gets an amber `3 → 2` pill), cards the next winner dropped travel
down into the OUT block and later leave to the left, cards they added slide
in from the left with a green NEW pill, battlefields do the same in their
row, the plate, header and Swiss run crossfade, and the previous pilot steps
down out of the corner before the next rises in. A rail of the winners'
headshots under the header shows where in the circuit the scene is. The
scene geometry mirrors `LegendDeckTall.tsx` constant for constant; change
one, change the other.

## Rules that are not style preferences

- **No cuts and no fades to black between lists.** Sam's direction. Every
  card has a lifecycle keyed by its name; if a transition needs a trick, it is
  a motion trick, not a dissolve.
- **The still and the animation share geometry.** `LegendDeckTall.tsx`'s
  `layoutFor` and the constants at the top of `LegendEvolution.tsx` are the
  same numbers. A layout change edits both.
- **Render frames before the video.** Three minutes per render adds up, and a
  frame shows every layout fault the video would.
- **Never `rm -rf` an output directory.** The render removes only the files it
  is about to write. Output folders are shared space.
- **No em dashes anywhere that renders.** House style. `src/lib/decks/
  house-style.test.ts` scans the string values in both generated props
  files (the generator's own header comment is outside the scan).
- **Keep the pilot cut-out bleeding off the bottom edge.** Registry photos
  are cropped at the waist; lifting one shows the edge. That is why the Swiss
  run crosses the slide above the bottom zone instead of running under the
  pilot.

## Delivering

Send the stills and the MP4 to the user: inline with SendUserFile when the
session has it, otherwise by path, and look at them yourself either way. In
the recap, name: pilots on the silhouette (no Registry photo), lists with no
registered deck, runs with `?` dots (the export lost a pairing, or an
opponent has no legend on record), any legend art or portrait that could not
be vendored, the head anchor you set, and **results the Regional Qualifier
floor hides**. The card counts RQs only, as the site's Top Players board
does, so a legend that won two Showdowns (Kennen: Murcia and Auckland) still
reads "0 wins"; say so before the user asks. Keep gaps as questions for the
user, never as guesses on the card.

Once the stills and the MP4 are verified, run `npm run remotion:cleanup`
before the recap. It deletes Remotion's leftovers in `%TEMP%` (frame folders,
asset downloads, slim bundles a killed run stranded, headless Chrome profiles)
and never touches the repo or an output folder. While another render is still
running it only takes items over 24 hours old. The hourly Windows task
`FlipDeck Remotion Temp Sweep` deletes anything over 24 hours old regardless,
so a crashed run still gets cleared.

## Reference files

- `references/layout.md`: the race card in both sizes, the deck slide in
  both sizes, the animation's scene timing, and the feedback history with
  what was removed and why.
- `references/data-rules.md`: how the race, the totals, the decklists, the
  runs and the sets are derived; where they differ from the site; the known
  blanks.
- `references/gotchas.md`: the render failures this pipeline has hit, from a
  full drive to a font timeout, with the fix for each.

## Remotion reference (community skill: remotion-best-practices)
Before changing or adding Remotion compositions, load `remotion-best-practices` for current API, timing, caption, and render guidance. Our pipeline rules in this skill and its references win on any conflict.
