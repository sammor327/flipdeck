# Gotchas

Six failure modes from the Vendetta batch. Every one of them rendered without
error and looked plausible, which is why they are worth reading before
debugging from scratch.

| # | Symptom | Cause |
|---|---|---|
| 1 | Background looks flat, no texture | in-flow `<Img>` painting under a positioned sibling |
| 2 | A battlefield stands on its end | scans arrive in two orientations |
| 3 | Cover frames a shoulder, not a face | crop measured off a thumbnail |
| 4 | Render dies at bundle time | `fs` pulled into the webpack bundle |
| 5 | Superseded PNGs in the output folder | slide numbering shifted |
| 6 | Copy printed over the FIRST 40 lockup | fixed sizes vs variable copy length |

---

## 1. The background silently stops rendering

**Symptom.** Content slides show a flat near-black instead of the supplied
plate. Nothing errors. It reads as a plausible dark background, which is why it
survived a full batch and a visual review.

**Cause.** Inside an `AbsoluteFill`, an in-flow `<Img style={{width:'100%',
height:'100%'}}>` paints *beneath* an absolutely-positioned sibling, because
positioned elements paint after in-flow content. The backdrop had a solid
`#0d0d0d` `AbsoluteFill` followed by an in-flow plate image, so the fill covered
the plate on every slide.

**Fix.** Wrap every layer in `AbsoluteFill` so paint order is JSX order.

**Guard.** `npm run f40:check` samples margin pixels of each rendered content
slide against the plate. Against the broken renders it failed all 31. Run it
after any change to the backdrop, the `Frame`, or layer order.

Worth noting how this was found: the owner said "your check might be missing the
background because it's so slightly different." Verifying that the *file* was
correct was not the same as verifying the file reached the *pixels*.

## 2. Battlefields come in two orientations

**Symptom.** One battlefield renders portrait while the others are landscape.

**Cause.** Rift Registry serves battlefields portrait with the card turned 90°
(744x1039, title reading bottom-to-top). The TCGplayer CDN, which is the only
source for Vendetta, serves them already landscape as printed (Risen Altar
VEN-163 is 437x313). Rotating unconditionally stands the landscape ones up.

**Fix.** `BattlefieldArt` in `decks/ui.tsx` takes `rotate`. The build stamps
`landscape` on each battlefield by measuring the vendored file *after*
downloading it, using `src/lib/decks/imagesize.ts` — a hand-rolled PNG/JPEG/WebP
header reader, since the repo has no image dependency.

This will keep mattering: every future Vendetta-and-later battlefield arrives
landscape.

## 3. Cover crops measured off a thumbnail

**Symptom.** The cover frames a shoulder, a hood, or empty background instead of
the legend's face.

**Cause.** The cut-outs are tight to their own bounding boxes and the poses
differ wildly — Akali leaps horizontally, Ambessa stands tall, Kennen's ears
make his head far wider in frame than a human legend's. Estimating the face
position from a small contact sheet put Zed's mask at 39%/18% when it is
actually at 57%/27%.

**Fix.** Use `scripts/cover_crop.py`. Generate a grid overlay of the
full-resolution PNG, read the face box off it, and let the script do the
arithmetic. The derivation: scale so the head lands at ~38-45% of 1350px, then
offset so the face centre sits near (46%, 26%) of the canvas. That is why
`height` runs 200-560% and the offsets are large and negative.

Ambessa is the only one of the four that upscales (about 1.5x), because her
cut-out is the narrowest. She is the one to check first if softness appears.

## 4. `fs` in the Remotion bundle

**Symptom.** The render fails at bundle time with webpack complaining it cannot
resolve `fs`.

**Cause.** Importing any *value* from `first40-build.ts` (or `guide.ts`) into a
component. The builder reaches the catalog, the catalog reaches the filesystem.
A type-only import is erased and is fine; a value import is not.

**Fix.** Pure types and helpers live in `first40-shape.ts`. Components import
only from there.

## 5. Stale slide numbering

**Symptom.** An output folder contains both `09-outro.png` and `12-outro.png`,
and it is not obvious which is current.

**Cause.** Slide numbering shifts whenever a deck gains or loses a slide, so a
previous run's files sit alongside the new ones.

**Fix.** The render clears the top-level `*.png` in each deck's directory before
writing. **Not recursively, and never a directory** — an earlier version used
`rmSync(dir, {recursive: true})` and destroyed a `Renders/` sub-folder of
hand-made PSDs the owner had put next to the output. Only four of seven were
recoverable, from Photoshop AutoRecover.

Treat output directories as shared space. People put things next to your output.

## 6. Copy overflowing the lockup

**Symptom.** The last line of a card-group body prints over the FIRST 40 lockup,
or a row of cards runs off the right edge.

**Cause.** Fixed art heights and type sizes against copy that varies a lot per
deck. Ambessa's core groups were the longest in the batch and were the first to
collide.

**Fix.** Two independent bits of fitting, both in the codebase already:

- `fitGroups()` in `first40-shape.ts` estimates the stacked height and shrinks
  art first, then body type, down to a legibility floor of 20px.
- `GroupBlock` shrinks art to fit the row width, because four cards at the
  lone-group height are wider than the slide.

Both are unit-tested in `first40-shape.test.ts`. If a slide still collides,
prefer cutting copy over shrinking further — the owner's instruction on the
Ambessa slide was "reduce some of the text", not "make it fit".
