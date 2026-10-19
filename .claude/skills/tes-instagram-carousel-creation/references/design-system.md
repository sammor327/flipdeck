# Design system

The look is the owner's own Photoshop pass over the first alpha render, ported
into code. When something needs to change visually, the right instinct is to ask
for the source art rather than rebuild it by eye — a procedural grain and a
hand-built FIRST|40 mark were both close but not the same, and both were
replaced by the supplied PNGs.

## Assets

All vendored, so a render never depends on a live CDN.

| Asset | Path | Notes |
|---|---|---|
| Content-slide plate | `public/brand/f40/background.png` | exactly 1080x1350, drops in 1:1 |
| FIRST\|40 mark | `public/brand/f40/logo.png` | cropped to its alpha bbox, 854x463 (1.844:1), placed by height |
| Cover background | `public/brand/f40/cover-background.png` | arrow cluster on dark grain |
| Cover foreground | `public/brand/f40/cover-foreground.png` | teal wash + grade + **lockup already baked in** |
| Legend cut-outs | `public/legends/<Name>.png` | full-body transparent, 3-4k px, ~50 available |
| Domain icons | `public/brand/runes/<domain>.png` | copies of the official pack |
| Card scans | `public/deck-cards/<CARD-ID>.<ext>` | vendored by the build |

Two things about those paths:

- **Domain icons are copies** of `public/runes-icons/` because Next.js will not
  serve public paths containing `[...]` (it reads them as route syntax) and the
  official pack names files `[Domain] Chaos.png`. Re-copy after pack updates.
- **Card art extensions vary.** Registry art is WebP, TCGplayer art is JPEG.
  `artFileName()` derives the real extension; writing JPEG bytes to a `.webp`
  name only worked through browser sniffing.

## Colour and type

```
F40_GREEN  #06ff00    one accent for every deck, sampled off the owner's logo
F40_BG     #0d0d0d    fallback under the plate
```

The accent is deliberately **not** the deck's domain colour. The series reads as
a series and the card art supplies the variety. An earlier version keyed the
accent to the legend's first domain and it made four unrelated-looking posts.

Type is Akzidenz-Grotesk Next via `../fonts`, same as every other TES piece.

## The cover, layer by layer

1. `cover-background.png`
2. the legend cut-out, positioned per deck
3. `cover-foreground.png`
4. deck name + domain icons + hook

The foreground is a single RGBA plate: low-alpha teal wash over the top ~48%, a
hard grade from ~55%, and **the FIRST 40 lockup baked in from ~79%**. So the
cover must not draw its own `Lockup`, and the copy has to land in the band
between the grade and the lockup (`LOCKUP_BAND` in `First40.tsx`).

**The legend faces into the empty right half**, where the name and hook sit
below. Most cut-outs already do. Nasus faces left, so his entry carries
`flip: true` and the renderer mirrors him with `transform: scaleX(-1)`.

Measure the head box on the *unflipped* grid either way and pass `--flip` to
`cover_crop.py`; it mirrors the box before the offset arithmetic, because the
transform flips about the element's own centre and a `left` computed from the
unmirrored box puts the face off-canvas. Do not add a `transform-origin` to
that Img without redoing the maths.

## Slide 2, the identity board

A condensed, vertically centred block (owner-directed, 2026-08-05; it
previously spread edge to edge with `space-evenly`). Three stats:

- **DIFFICULTY** — authored per deck in `first40.ts`.
- **SPEED** — derived from the main deck's mean energy cost, and **overridable
  via `identity.speed`** when the curve lies about the deck. Leave it unset by
  default; the derived value cannot drift from the decklist, and that is the
  point. Renekton is the case the override exists for: a 3.6 mean derives to
  "Slow" when the Legend's whole gimmick is cheating six-drops out on turn 2,
  so his entry sets `speed: "Fast"` (owner-directed, 2026-08-05).
- **TO BUILD** — a price band from `priceBand()`; the bands and the reasoning
  live under Copy rules below. Computed from the live cheapest-printing market
  total: tcgcsv is fetched fresh on every build, so the figure is as current
  as the last `f40:build`. Changing the bands means re-rendering every deck's
  slide 2.

## Slide anatomy

Every content slide is `Frame`: backdrop, an optional head pinned to the top,
children justified in the remaining height, and the lockup footer. Heads appear
on `battlefields`, `core-N` and `list-visual` only. The identity board and
`deck-rest`-style slides run without one, because the content already says what
the slide is.

`background: false` on the composition drops the fill and the plate so
`renderStill` emits true alpha. That is the whole transparent pipeline; it is
carried on React context rather than threaded as a prop because every slide goes
through `Frame`.

## Copy rules

**No em dashes anywhere that renders.** House style, owner-directed. Authored
copy is written without them; card rules text from the catalog goes through
`stripEmDash()` in `catalog.ts`, which reads a keyword separator
(`[DEATHKNELL] — Play…`) as a colon and any other dash as a comma.
`src/lib/decks/house-style.test.ts` scans the generated props and fails if one
reappears, so new copy is caught before it renders.

**No card name on screen without its art on the same slide.** This is the rule
that operationalises "don't go deep too early". The slide it came from named
eight cards and mechanics before the viewer had seen a single card. It is not
enforced by a test yet; it is a writing discipline.

**Fragments on the identity board, sentences elsewhere.** Slide 2 exists to
answer "what kind of deck is this" in about a second. Its three blocks sit as
one condensed, vertically centred stack; `space-evenly` spread them edge to edge
and stranded them with dead grain underneath.

**TO BUILD is a band, never an exact figure.** `priceBand()` in
`first40-shape.ts`: `Under $50` · `$50-$100` · `$100-$175` · `$175+`. An exact
total is stale within days of posting and invites the reader to audit a number
whose only job is to convey scale. The top boundary is $175 rather than a
rounder $150 because $150 split the Vendetta batch badly, putting Nasus
($153.86) in the same bucket as Kennen ($460). It is still derived live from the
market total, so it cannot drift from the data.

## Deliberately absent

Worth knowing so they do not get reintroduced as "improvements":

- **No win rates, meta share, tier placement or "best deck" framing.**
  Owner-directed. This is a how-to-play format, not a meta report. A competitive
  ranker still exists in the repo (`scripts/decks/slate.ts`) and is useful for
  *choosing* which deck to cover, but nothing it produces reaches a slide.
- **No TES wordmark or credit strip on content slides.** The lockup replaced it.
- **No arrow plates on content slides.** The cover carries the brand chrome.
