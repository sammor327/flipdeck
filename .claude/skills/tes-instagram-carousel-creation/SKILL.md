---
name: tes-instagram-carousel-creation
description: >
  Build and render the TES (Turn'em Sideways) "First 40" Instagram carousels:
  1080x1350 PNG slide decks that teach one Riftbound deck, generated from a
  decklist plus authored copy through Remotion. Covers adding a new deck end to
  end (transcribe the list, validate every card name against the merged
  catalog, author the identity board and card-group copy, place the legend
  cut-out on the cover, render, verify), re-rendering after a design change,
  and producing the true-alpha set for compositing. Use this whenever the user
  mentions First 40, F40, a deck carousel, an Instagram or IG carousel, "the
  slides", a specific slide ("fix slide 2", "the cover is wrong", "the decklist
  slide"), transparent or alpha PNGs of the slides, or wants a new legend added
  to the series — even when they only hand over a decklist image and say "make
  the carousel for this one", and even when the ask sounds like a small tweak
  ("the battlefield is rotated wrong", "that slide is too cramped"). Also use it
  when a render looks wrong and the cause is unclear, since most of the failure
  modes here are silent. Purely the image pipeline: shorts, VO scripts and
  captions are NOT covered here.
---

# TES Instagram Carousel Creation

One Riftbound deck becomes a 7-slide, 1080x1350 PNG carousel. Written from the
Vendetta launch batch (Zed, Akali, Ambessa, Kennen, 2026-07-31 to 2026-08-02),
including the redesign that followed the first post's Instagram insights.

**The expensive mistakes in this job are silent.** Nothing throws. A background
plate that never rendered looks like a plausible dark background. A battlefield
rotated the wrong way looks like a design choice. A cover crop measured off a
thumbnail frames a shoulder instead of a face. Every one of those shipped at
least once and was only caught by looking at pixels. So: **render, then look at
what you rendered, then run the checker.** Do not report a carousel done on the
strength of the render script exiting zero.

## What you produce

```
out/first40/<slug>/               01-cover.png … 07-outro.png   (posting set)
out/first40-transparent/<slug>/   same slides, true alpha       (compositing)
```

Copy the posting set wherever the batch lives, usually
`video review/<date> F40 Instagram/out/carousels/<deck>/`.

## Commands

```bash
npx tsx scripts/decks/validate.ts        # every card name resolves? run FIRST
npm run f40:build                        # props + vendor card art, no render
npm run f40:render                       # the 7-slide posting set
npm run f40:transparent                  # the alpha set
npm run f40:check                        # did the background plate actually render?
npx tsx scripts/decks/price-audit.ts f40-<slug>   # per-card prices behind TO BUILD
```

Both render commands accept `-- --only=f40-zed,f40-akali`. `f40:render --
--all-slides` restores the slides the posted set drops (strengths, weaknesses,
the text decklist, maybeboard) without changing the posted default.

## The slide set

`cover · identity · list-visual · core-N · battlefields · deck-rest · outro`

Seven slides, and the order is evidence-based rather than narrative: it came
from the first post's per-slide likes. `references/performance.md` has the
numbers and the reasoning. Two things you should not undo without new data:

- **The cover is the best-performing asset in the series** (39% of all likes,
  2.4% follow rate). Leave it alone unless asked directly.
- **The visual decklist sits at slide 3** because it was the only interior slide
  that lifted engagement. It used to be slide 5, behind two text slides.

## Where everything lives

| Thing | File |
|---|---|
| The 40 cards, battlefields, runes | `src/lib/decks/first40-decks.ts` |
| Identity board, hook, copy, cover crop | `src/lib/decks/first40.ts` |
| Builder (resolves cards, prices, art) | `src/lib/decks/first40-build.ts` |
| Types + slide order + fitting maths | `src/lib/decks/first40-shape.ts` |
| Slide components | `src/remotion/decks/First40.tsx` |
| Shared card/battlefield art primitives | `src/remotion/decks/ui.tsx` |
| Build + render + art vendoring | `scripts/decks/first40.ts` |

Compositions import **only** from `first40-shape.ts`, never from the builder.
The builder reaches the card catalog, the catalog reaches the filesystem, and
importing any value from it into a Remotion component drags `fs` into the
webpack bundle and kills the render.

## Adding a deck

### 1. Transcribe the list

Source of truth is the **autodeck plate** rendered for the video, not the
`<Name>Decklist.txt` beside it. On the Vendetta batch three decks matched and
Zed's txt was a different build entirely, contradicted by its own script. When
they disagree, the plate and the script win, and say so to the user rather than
picking silently.

Add to `first40-decks.ts`. Every deck is **39 main + 1 champion = 40**; that is
what the series name means, so a count of 38 is a transcription error to chase,
not a deck that happens to be short.

### 2. Validate before anything else

```bash
npx tsx scripts/decks/validate.ts
```

It fuzzy-matches every name and prints the closest catalog entries for misses.
This is the cheapest step in the pipeline and it protects the most expensive
failure, which is a wrong card name printed on a slide.

The catalog is **merged from two sources** and both are needed: Rift Registry
covers OGN/OGS/UNL/SFD with clean names and parsed domains, tcgcsv covers the
whole printed catalog including Vendetta plus prices. A VEN card does not exist
on the Registry side at all.

### 3. Author the copy

In `first40.ts`. The long-form source is the show's own script PDF, and the job
is condensing, not rewriting: every claim should trace to a line in the script
or to the printed card text. Where the two disagree, **the card wins** — the
Ambessa script called Rengar "accelerated" when the card actually reads Ambush.

**The doc can be a draft, and the recording outranks it.** When the deck's
resources folder contains the episode recording (a `MultiCorder7 ... .mp4`),
transcribe it and condense from the transcript, not the doc:

```bash
npx tsx scripts/shorts/transcribe.ts "video review/.../RESOURCES/<Name>/<recording>.mp4"
```

Renekton's doc listed "High Agency" as a strength; on camera the first
weakness is "very low agency", and the doc's weaknesses section was never
written at all. Whisper garbles card names ("Powering Pyrophint" is Towering
Pairofant, "seed of power" is Seat of Power) — resolve them against the
decklist rather than quoting them. Also check WHICH deck a recording covers
before trusting its transcript: the folders can hold more than one episode's
footage, and the timestamps in the filenames are the tell.

Two fields carry the format:

- **`identity`** — archetype, difficulty, and three strengths as 4-to-6-word
  fragments. This is slide 2, and it replaced a 107-word wall of prose that
  measured worst-in-class. Fragments, not sentences.
- **`core` / `deck`** — card groups. Core gets its own slide with copy; the
  deck groups collapse into one art-only grid, so their prose is for the
  caption rather than the slide.

Two rules the format depends on, both explained in
`references/design-system.md`: **no em dashes anywhere that renders**, and **no
card name on screen without its art on the same slide**.

### 4. Place the legend on the cover

The cover composites four layers, and the middle one is a full-body cut-out from
`public/legends/`. Framing is a tight portrait: head filling roughly the top
40%, body bleeding off every edge.

**Measure it, do not eyeball it.** Zed's mask sits at 57%/27% of his cut-out;
a small contact sheet suggested 39%/18% and that crop framed his shoulder.

```bash
SKILL=.claude/skills/tes-instagram-carousel-creation
python $SKILL/scripts/cover_crop.py public/legends/Zed.png --grid /tmp/zed-grid.jpg
# read the head box off the grid, then:
python $SKILL/scripts/cover_crop.py public/legends/Zed.png \
  --face 0.50 0.197 0.645 0.348 --head-fraction 0.45
```

It prints the `cover: { file, height, left, top }` line to paste in. That exact
command reproduces Zed's shipped placement, so it doubles as a self-test.

`--head-fraction` is the one judgement call: how much of the canvas the head
should fill. The shipped four range from 0.28 to 0.45 depending on how much
headgear and hair the measurement swept in. Expect the tool to get you within a
few percent and to need one look at the render.

### 4b. Check the price before you trust the band

`f40:build` fetches prices live from tcgcsv on every run, so they are never
stale by caching. What they can be is *wrong*: a card the catalog fails to price
is silently counted as $0, which drags the total down a band without any error.

```bash
npx tsx scripts/decks/price-audit.ts f40-<slug>
```

It prints tcgcsv's own `last-updated` stamp, every card's unit price, and an
explicit line for anything unpriced. Two things to confirm: the stamp is within
the last few days, and it says "every card priced". A handful of cards usually
carry most of the total, so a single mispriced chase card moves the band.

### 5. Render and look

```bash
npm run f40:render -- --only=f40-<slug>
```

Then **open the PNGs**. Check the cover framing, that battlefields read
landscape, that nothing overlaps the FIRST 40 lockup, and that the background
has visible texture rather than flat black.

### 6. Verify and deliver

```bash
npm run f40:check          # samples margin pixels against the plate
npm run f40:transparent    # the alpha set, if wanted
npm run remotion:cleanup   # last, once the PNGs are verified
```

`remotion:cleanup` deletes Remotion's leftovers in `%TEMP%` (frame folders,
asset downloads, bundle copies of `public/`, headless Chrome profiles) and
never touches the repo or an output folder. `f40:render` removes its own
13 GB bundle on exit; this clears whatever a killed run stranded. While
another render is still running it only takes items over 24 hours old. The
hourly Windows task `FlipDeck Remotion Temp Sweep` deletes anything over 24
hours old regardless.

## Rules that are not style preferences

- **Never `rm -rf` an output directory.** The render clears only the top-level
  `*.png` it wrote. An earlier version wiped the folder and destroyed a
  sub-folder of hand-made PSDs someone had put next to the output. Output
  directories are shared space.
- **Re-run `f40:check` after any change to the backdrop, the Frame, or layer
  order.** It exists because the background silently stopped rendering for a
  full batch and looked fine.
- **Vendor assets with `cp`, not a Pillow re-save.** Re-encoding preserves
  pixels but changes the hash, which makes "did the new file land?"
  unanswerable by checksum.

## Reference files

- `references/gotchas.md` — the six failure modes that each cost a render
  cycle, with the symptom, the cause and the fix. Read this when a render looks
  wrong and the cause is not obvious. It will usually be in here.
- `references/design-system.md` — assets, colours, slide anatomy, the copy
  rules, and what is deliberately absent.
- `references/performance.md` — the Akali post's numbers, the per-slide like
  distribution, and what the current slide order is betting on. Read before
  changing the slide set.

## Not this skill

Shorts and VO scripts are `tes-short-creation`. Video titles, thumbnails and
descriptions are `tes-video-packaging`. Instagram **captions** for these
carousels are written per batch and live with the batch, not here.

## Remotion reference (community skill: remotion-best-practices)
Before changing or adding Remotion compositions, load `remotion-best-practices` for current API, timing, caption, and render guidance. Our pipeline rules in this skill and its references win on any conflict.
