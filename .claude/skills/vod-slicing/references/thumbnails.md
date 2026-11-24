# Thumbnail Rebuild Reference

Rebuilding a layered PSD "VS" thumbnail template per match, with real card art
and per-match text. Written from the CN vs The World batch (1920x1080 template,
5 thumbnails).

## Contents
1. [Why rebuild rather than edit exports](#why-rebuild-rather-than-edit-exports)
2. [Reading the template](#reading-the-template)
3. [Solving card placement](#solving-card-placement)
4. [Typography from the text engine](#typography-from-the-text-engine)
5. [Compositing order](#compositing-order)
6. [Card art sourcing](#card-art-sourcing)
7. [Template traps](#template-traps)
8. [Event-themed thumbnails in Remotion](#event-themed-thumbnails-in-remotion)

## Why rebuild rather than edit exports

A designer handing over "the pieces" usually means flattened JPEGs, which lose
exactly what you need. In the reference batch the folder contained `BG.jpg`,
`LEGENDS.jpg` and `TEXT.jpg`, and:

- `TEXT.jpg` was **entirely blank** — white type exported on white with no
  alpha. Verified by checking pixel min/max: `min = 255`.
- `LEGENDS.jpg` had the cards flattened onto white, so there was no way to lift
  them cleanly.

The PSD next to them held everything: per-layer alpha, and a text engine
recording font, size, tracking and baseline. `build_thumbnails.py --calibrate`
prints all of it. Always check whether a PSD exists before working around the
exports.

## Reading the template

`--calibrate` dumps three things:

1. **Layer list in compositing order** with bbox, opacity and blend mode. Note
   which layers sit above the artwork slot — those must go back on top.
2. **Card placement** solved from layer alpha (below).
3. **Typography** per text layer (below).

## Solving card placement

Do not measure card corners from extreme points — rounded corners sit inside
the true rectangle and over-measure the long axis by a few percent. Instead
sweep the rotation that minimises the axis-aligned bounding area of the layer's
alpha; the minimum lands on the true angle, and the box at that angle gives the
true size and centre. `fit_rect()` in `build_thumbnails.py` does this.

Reference template result:

| slot | angle | size | centre |
|---|---|---|---|
| left | `+6.45°` | 565 x 789 | (442.1, 478.7) |
| right | `−6.45°` | 565 x 789 | (1460.9, 478.7) |

The solved aspect (789/565 = 1.3965) matched the source card art's native
2000/1432 = 1.3966, which is a good sanity check that the fit is right.

Apply a rounded-rect alpha to the card before placing it — TCGplayer art has
white square corners with the card's rounded corners showing through. Detect
the radius by walking the top edge until the pixel stops being white; it comes
out around 5.6% of the card width.

## Typography from the text engine

Photoshop stores the em size *before* the layer transform scales it, so the
rendered size is `FontSize * transform[0]`. Tracking is in 1/1000 em. The
reference template:

| layer | font | size | tracking | anchor x | baseline y |
|---|---|---|---|---|---|
| LEFTPLAYER | Arial-Black | 48.52 | −0.125 em | 775.18 | 611.37 |
| RIGHTPLAYER | Arial-Black | 48.52 | −0.125 em | 1110.18 | 296.37 |
| ROUND | Arial-Black | 89.42 | −0.125 em | 960.18 | 961.29 |
| TOURNAMETNNAME | ArialMT | 38.78 | −0.125 em | 960.18 | 1008.64 |

Notes that saved time:

- The brand font was **not** used in this template — it is Arial Black. Match
  the template, not the brand guide, unless the user says otherwise.
- `FillColor` was flat white with no layer effects. The apparent gradient on
  the rendered sample is JPEG artefacting on antialiased edges, not a gradient
  overlay. Confirm before recreating an effect that isn't there.
- Captions/labels render uppercase (`FontCaps: 2`), so only word content
  matters for fixes, not casing.
- PIL has no tracking support: draw glyph by glyph, advancing by
  `getlength(ch) + tracking`. Render at 4x and downsample for clean edges.
- Long values need a shrink-to-fit rule. `ROWAN WHITETHORN` overflowed the
  ~460px name slot and had to step down.

## Compositing order

Composite in PSD order. In the reference template the stack was:

```
BG → ARROWLEFT → ARROWRIGHT → [CARDS] → [TEXT] → VS → texture(10%) → EVENT LOGO
```

The `VS` mark and `EVENT LOGO` sit **above** the artwork, so pasting cards onto
a flattened background export would cover them. Build the base from the layers
below the card slot, add cards and text, then re-composite the layers above.
Layers frequently extend past the canvas (the arrow plates ran from −641 to
2246), so clip both source and destination rects when pasting.

## Card art sourcing

`fetch_card_art.py` pulls from tcgcsv, TCGplayer's daily catalogue mirror.
Practical notes:

- tcgcsv **401s the default user-agent** — send a real one.
- The product path is `/tcgplayer/<category>/<groupId>/products`. Riftbound is
  category 89. Legends are `extendedData["Card Type"] == "Legend"`.
- Largest CDN image is `product-images.tcgplayer.com/fit-in/2000x2000/<pid>.jpg`
  at 1432x2000. Not every printing has one: the standard-frame Annie (680247)
  and Lux (680262) both 404 while their starter-deck printings resolve.
- **Which printing is a content question.** The broadcast's own decklist screen
  showed `Lady of Luminosity · STARTER · OGS 021/024`, confirming the starter
  frame was what the player actually used — so the fallback happened to be
  correct rather than merely available. Check before assuming.
- Verify card-name spellings against the catalogue before writing any text or
  caption fix. Real corrections from this batch: `Patched Porobot` (not "Poro
  Bot"), `The Ruination`, `Tasty Faefolk`. Things that returned no match —
  "Tide Turner", "Starcrossed", "Chosen Champion" — were left alone rather than
  guessed at.

## Template traps

**A mirrored slot may be an artifact, not a design.** The reference PSD flipped
its right-hand card horizontally, which looks like deliberate symmetry — but
both slots held the *same* card (Mel), so flipping cost nothing. With two
different legends the flipped card's text reads backwards. The broadcast's own
matchup graphic mirrored the *tilt* and not the artwork, which settled it.
When a template detail only makes sense because of placeholder content,
check it against how the property does it elsewhere.

**Legibility over fidelity, when the template can't have known.** Player names
overlap the card art by design. That was fine in the sample (dark card art) and
bad for a long name landing on a bright gold title bar. A soft drop shadow
behind the names only fixed it without changing the look. Flag deviations like
this to the user rather than silently diverging.

**Check output size.** YouTube caps thumbnails at 2 MB; 1920x1080 at JPEG
quality 92 with no chroma subsampling came out around 0.6 MB, so there is
plenty of headroom.

## Event-themed thumbnails in Remotion

The PSD rebuild gives the house TES look. When Sam wants thumbnails themed on
the event instead (Gen.G, 2026-11-23: "themed after Gen.G with the background
to match it"), build a Remotion still comp, not a second PSD.

- **Comp:** `src/remotion/vodthumb/GenGThumb.tsx`, 1920x1080, five looks
  behind one `layout` prop (a Key Art, b Editorial, c Split, d Poster, e
  Broadcast re-skin). Props: `layout`, `round`, `left` and `right`
  (`{name, champ}`). Card art comes from `public/vodend/<Legend>.jpg`, event
  parts from `public/vodthumb/geng/`. For a new event, copy the comp and swap
  the parts; keep the `layout` prop so the approved mock is the real comp.
- **Own entry point:** `src/remotion/vodthumb/entry.tsx` registers only this
  still, so a render does not bundle or touch the shared `Root.tsx`:
  `npx remotion still src/remotion/vodthumb/entry.tsx GenGThumb out.png --props=<file.json>`.
  Pass props as a **file path**: an apostrophe in a name or legend (Kai'Sa)
  breaks inline JSON on the command line.
- **Event art:** take it from the organiser's key art. The Gen.G PSD
  (2400x3000) had the skyline with gold rays, the "2026" bar, the Showdown
  Series mark and the Riftbound + Gen.G lockup as separate layers; export them
  as PNGs. Its type was a trial font that was not installed, so the comp uses
  Akzidenz-Grotesk Next. Brand values: Gen.G gold `#cdaf72`, orange `#e67523`.
- **Mocks first.** Render 4 to 6 layouts on two real matches (a short name and
  the longest one), put them on one contact sheet, and let Sam pick before you
  render the batch. Sam picked D Poster and asked for the top lockup to match
  the broadcast header (TES logo + green COVERAGE tag, the gold bar, the
  event mark), so check the stream's own graphics for a lockup to reuse.
- **Long names:** size the name bars from the longest name in the batch
  (Gen.G: "Bilgewaterbaddie", "DSG Awesumrosum"). A mirror match (Kennen vs
  Kennen) shows the same card twice; that is correct.
- **Finish:** convert the PNGs to JPEG quality 92, check every file is
  1920x1080 and under 2 MB, keep the same file names as the set they replace,
  and send Sam a contact sheet of the whole batch.
